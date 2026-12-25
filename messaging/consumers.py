import json
from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer
from django.utils import timezone


class ChatConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        user = self.scope.get('user')
        if not user or not user.is_authenticated:
            await self.close(code=4001)
            return

        self.user = user
        self.conversation_id = int(self.scope['url_route']['kwargs']['conversation_id'])
        allowed = await self.can_access_conversation(self.conversation_id, user.id)
        if not allowed:
            await self.close(code=4003)
            return

        self.group_name = f'chat_{self.conversation_id}'
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

        # Mark any undelivered messages from the other user as delivered now
        delivered_ids = await self.mark_messages_delivered(self.conversation_id, self.user.id)
        if delivered_ids:
            await self.channel_layer.group_send(
                self.group_name,
                {
                    'type': 'delivered_receipt',
                    'recipient_id': self.user.id,
                    'message_ids': delivered_ids,
                },
            )
        await self.channel_layer.group_send(
            self.group_name,
            {
                'type': 'presence_event',
                'user_id': self.user.id,
                'is_online': True,
                'last_seen_label': 'Active now',
            },
        )

    async def disconnect(self, close_code):
        if hasattr(self, 'group_name'):
            await self.channel_layer.group_send(
                self.group_name,
                {
                    'type': 'presence_event',
                    'user_id': self.user.id,
                    'is_online': False,
                    'last_seen_label': 'Active just now',
                },
            )
            await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def receive(self, text_data):
        try:
            data = json.loads(text_data)
        except json.JSONDecodeError:
            return

        action = data.get('action')
        if action == 'send_message':
            content = (data.get('content') or '').strip()
            reply_to_id = data.get('reply_to_id')
            client_nonce = data.get('client_nonce')
            if not content or len(content) > 2000:
                return
            if not await self.can_access_conversation(self.conversation_id, self.user.id):
                await self.close(code=4003)
                return
            msg_dict = await self.save_message(self.conversation_id, self.user.id, content, reply_to_id=reply_to_id)
            if client_nonce:
                msg_dict['client_nonce'] = str(client_nonce)[:64]
            await self.channel_layer.group_send(
                self.group_name,
                {'type': 'chat_message', 'message': msg_dict},
            )
        elif action == 'typing':
            is_typing = bool(data.get('is_typing'))
            await self.channel_layer.group_send(
                self.group_name,
                {
                    'type': 'typing_event',
                    'user_id': self.user.id,
                    'username': self.user.username,
                    'display_name': self.user.get_display_name(),
                    'is_typing': is_typing,
                },
            )
        elif action == 'ack_delivered':
            message_id = data.get('message_id')
            updated_ids = await self.mark_messages_delivered(self.conversation_id, self.user.id, message_id=message_id)
            if updated_ids:
                await self.channel_layer.group_send(
                    self.group_name,
                    {
                        'type': 'delivered_receipt',
                        'recipient_id': self.user.id,
                        'message_ids': updated_ids,
                    },
                )
        elif action == 'mark_read':
            updated_ids = await self.mark_messages_read(self.conversation_id, self.user.id)
            if updated_ids:
                await self.channel_layer.group_send(
                    self.group_name,
                    {
                        'type': 'read_receipt',
                        'reader_id': self.user.id,
                        'message_ids': updated_ids,
                    },
                )
        elif action == 'react':
            message_id = data.get('message_id')
            emoji = (data.get('emoji') or '').strip()[:16]
            if message_id and emoji:
                summary = await self.toggle_reaction(int(message_id), self.user.id, emoji)
                if summary is not None:
                    await self.channel_layer.group_send(
                        self.group_name,
                        {
                            'type': 'reaction_update',
                            'message_id': int(message_id),
                            'reactions': summary,
                            'actor_id': self.user.id,
                            'emoji': emoji,
                        },
                    )
        elif action == 'edit_message':
            message_id = data.get('message_id')
            content = (data.get('content') or '').strip()
            if message_id and content and len(content) <= 2000:
                updated = await self.edit_message(int(message_id), self.user.id, content)
                if updated is not None:
                    await self.channel_layer.group_send(
                        self.group_name,
                        {
                            'type': 'message_edited',
                            'message': updated,
                        },
                    )
        elif action == 'delete_message':
            message_id = data.get('message_id')
            if message_id:
                deleted_id = await self.delete_message(int(message_id), self.user.id)
                if deleted_id is not None:
                    await self.channel_layer.group_send(
                        self.group_name,
                        {
                            'type': 'message_deleted',
                            'message_id': deleted_id,
                        },
                    )

    async def chat_message(self, event):
        await self.send(text_data=json.dumps({
            'event': 'message',
            'message': event['message'],
        }))

    async def typing_event(self, event):
        if event['user_id'] != self.user.id:
            await self.send(text_data=json.dumps({
                'event': 'typing',
                'username': event['username'],
                'display_name': event['display_name'],
                'is_typing': event['is_typing'],
            }))

    async def delivered_receipt(self, event):
        await self.send(text_data=json.dumps({
            'event': 'delivered_receipt',
            'recipient_id': event['recipient_id'],
            'message_ids': event['message_ids'],
        }))

    async def read_receipt(self, event):
        await self.send(text_data=json.dumps({
            'event': 'read_receipt',
            'reader_id': event['reader_id'],
            'message_ids': event['message_ids'],
        }))

    async def reaction_update(self, event):
        await self.send(text_data=json.dumps({
            'event': 'reaction',
            'message_id': event['message_id'],
            'reactions': event['reactions'],
            'actor_id': event.get('actor_id'),
            'emoji': event.get('emoji'),
        }))

    async def message_edited(self, event):
        await self.send(text_data=json.dumps({
            'event': 'message_edited',
            'message': event['message'],
        }))

    async def message_deleted(self, event):
        await self.send(text_data=json.dumps({
            'event': 'message_deleted',
            'message_id': event['message_id'],
        }))

    async def presence_event(self, event):
        if event['user_id'] != self.user.id:
            await self.send(text_data=json.dumps({
                'event': 'presence',
                'user_id': event['user_id'],
                'is_online': event['is_online'],
                'last_seen_label': event['last_seen_label'],
            }))

    @database_sync_to_async
    def can_access_conversation(self, conv_id, user_id):
        from friends.models import Block, Friendship
        from .models import Conversation
        try:
            conv = Conversation.objects.select_related('user1', 'user2').get(id=conv_id)
        except Conversation.DoesNotExist:
            return False
        if user_id not in (conv.user1_id, conv.user2_id):
            return False
        if Block.is_blocked_either_way(conv.user1, conv.user2):
            return False
        return Friendship.are_friends(conv.user1, conv.user2)

    @database_sync_to_async
    def save_message(self, conv_id, user_id, content, reply_to_id=None):
        from accounts.models import User
        from notifications.services import create_notification
        from .models import Conversation, Message
        conv = Conversation.objects.select_related('user1', 'user2').get(id=conv_id)
        sender = User.objects.get(id=user_id)
        reply_obj = None
        if reply_to_id:
            try:
                reply_obj = Message.objects.get(id=int(reply_to_id), conversation=conv)
            except (Message.DoesNotExist, ValueError, TypeError):
                reply_obj = None
        msg = Message.objects.create(
            conversation=conv,
            sender=sender,
            content=content,
            reply_to=reply_obj,
        )
        conv.save(update_fields=['updated_at'])
        recipient = conv.other_user(sender)
        create_notification(
            recipient=recipient,
            actor=sender,
            notif_type='new_message',
            title=f'New message from {sender.get_display_name()}',
            body=content[:120],
            link=f'/messages/{sender.username}/',
        )
        return msg.to_dict()

    @database_sync_to_async
    def mark_messages_delivered(self, conv_id, user_id, message_id=None):
        from .models import Message
        qs = Message.objects.filter(conversation_id=conv_id, is_delivered=False).exclude(sender_id=user_id)
        if message_id:
            try:
                qs = qs.filter(id=int(message_id))
            except (ValueError, TypeError):
                return []
        ids = list(qs.values_list('id', flat=True))
        if ids:
            qs.update(is_delivered=True, delivered_at=timezone.now())
        return ids

    @database_sync_to_async
    def mark_messages_read(self, conv_id, user_id):
        from .models import Message
        now = timezone.now()
        qs = Message.objects.filter(conversation_id=conv_id, is_read=False).exclude(sender_id=user_id)
        ids = list(qs.values_list('id', flat=True))
        if ids:
            qs.filter(is_delivered=False).update(is_delivered=True, delivered_at=now)
            qs.update(is_read=True, read_at=now)
        return ids

    @database_sync_to_async
    def toggle_reaction(self, message_id, user_id, emoji):
        from .models import Message, MessageReaction
        try:
            msg = Message.objects.get(id=message_id, conversation_id=self.conversation_id, is_deleted=False)
        except Message.DoesNotExist:
            return None
        existing = MessageReaction.objects.filter(message=msg, user_id=user_id, emoji=emoji).first()
        if existing:
            existing.delete()
        else:
            MessageReaction.objects.create(message=msg, user_id=user_id, emoji=emoji)
        return msg.reaction_summary()

    @database_sync_to_async
    def edit_message(self, message_id, user_id, content):
        from .models import Message
        try:
            msg = Message.objects.select_related('sender', 'reply_to__sender').get(
                id=message_id,
                conversation_id=self.conversation_id,
                sender_id=user_id,
                is_deleted=False,
            )
        except Message.DoesNotExist:
            return None
        msg.content = content
        msg.is_edited = True
        msg.edited_at = timezone.now()
        msg.save(update_fields=['content', 'is_edited', 'edited_at'])
        return msg.to_dict()

    @database_sync_to_async
    def delete_message(self, message_id, user_id):
        from .models import Message
        try:
            msg = Message.objects.get(
                id=message_id,
                conversation_id=self.conversation_id,
                sender_id=user_id,
                is_deleted=False,
            )
        except Message.DoesNotExist:
            return None
        msg.is_deleted = True
        msg.deleted_at = timezone.now()
        msg.content = ''
        if msg.image:
            msg.image.delete(save=False)
            msg.image = None
        msg.save(update_fields=['is_deleted', 'deleted_at', 'content', 'image'])
        return msg.id
