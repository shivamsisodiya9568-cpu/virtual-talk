import json
from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer

# In-memory active room occupants: {room_id: {user_id: occupant_dict}}
ROOM_OCCUPANTS = {}


class RoomConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        user = self.scope.get('user')
        if not user or not user.is_authenticated:
            await self.close(code=4001)
            return

        self.user = user
        self.room_id = int(self.scope['url_route']['kwargs']['room_id'])
        allowed = await self.can_enter_room(self.room_id, user.id)
        if not allowed:
            await self.close(code=4003)
            return

        self.group_name = f'room_{self.room_id}'
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

        occupant = await self.build_occupant_info(user.id)
        ROOM_OCCUPANTS.setdefault(self.room_id, {})[user.id] = occupant

        # Send current occupants list to the joining user
        await self.send(text_data=json.dumps({
            'event': 'room_state',
            'occupants': list(ROOM_OCCUPANTS[self.room_id].values()),
        }))

        # Notify others in the room
        await self.channel_layer.group_send(
            self.group_name,
            {
                'type': 'occupant_joined',
                'occupant': occupant,
            },
        )

    async def disconnect(self, close_code):
        if hasattr(self, 'room_id') and hasattr(self, 'user'):
            room_map = ROOM_OCCUPANTS.get(self.room_id, {})
            room_map.pop(self.user.id, None)
            if hasattr(self, 'group_name'):
                await self.channel_layer.group_send(
                    self.group_name,
                    {
                        'type': 'occupant_left',
                        'user_id': self.user.id,
                    },
                )
                await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def receive(self, text_data):
        try:
            data = json.loads(text_data)
        except json.JSONDecodeError:
            return

        # Re-verify room access (e.g. if friendship was removed)
        if not await self.can_enter_room(self.room_id, self.user.id):
            await self.send(text_data=json.dumps({'event': 'access_revoked'}))
            await self.close(code=4003)
            return

        action = data.get('action')
        if action == 'move':
            x = float(data.get('x', 0))
            z = float(data.get('z', 0))
            rot_y = float(data.get('rotY', 0))
            x = max(-4.4, min(4.4, x))
            z = max(-4.0, min(4.0, z))
            occ = ROOM_OCCUPANTS.get(self.room_id, {}).get(self.user.id)
            if occ:
                occ['x'] = x
                occ['z'] = z
                occ['rotY'] = rot_y
            await self.channel_layer.group_send(
                self.group_name,
                {
                    'type': 'avatar_moved',
                    'user_id': self.user.id,
                    'x': x,
                    'z': z,
                    'rotY': rot_y,
                },
            )
        elif action == 'walk_chat':
            msg = (data.get('message') or '').strip()[:500]
            if not msg:
                return
            chat_dict = await self.save_room_chat(self.room_id, self.user.id, msg)
            await self.channel_layer.group_send(
                self.group_name,
                {
                    'type': 'walk_chat_msg',
                    'chat': chat_dict,
                },
            )
        elif action == 'toggle_silent':
            silent = bool(data.get('silent'))
            occ = ROOM_OCCUPANTS.get(self.room_id, {}).get(self.user.id)
            if occ:
                occ['silent'] = silent
            await self.channel_layer.group_send(
                self.group_name,
                {
                    'type': 'silent_toggled',
                    'user_id': self.user.id,
                    'silent': silent,
                },
            )
        elif action == 'emote':
            emoji = (data.get('emoji') or '').strip()[:8]
            anim = (data.get('anim') or '').strip()[:16]
            if emoji:
                await self.channel_layer.group_send(
                    self.group_name,
                    {
                        'type': 'avatar_emote',
                        'user_id': self.user.id,
                        'emoji': emoji,
                        'anim': anim,
                    },
                )
        elif action == 'set_anim':
            anim = (data.get('anim') or 'idle').strip()[:16]
            if anim in ('idle', 'walk', 'sit', 'wave', 'dance', 'heart'):
                occ = ROOM_OCCUPANTS.get(self.room_id, {}).get(self.user.id)
                if occ:
                    occ['anim'] = anim
                await self.channel_layer.group_send(
                    self.group_name,
                    {
                        'type': 'avatar_anim',
                        'user_id': self.user.id,
                        'anim': anim,
                    },
                )
        elif action == 'draw_stroke':
            stroke = {
                'x1': float(data.get('x1', 0)),
                'y1': float(data.get('y1', 0)),
                'x2': float(data.get('x2', 0)),
                'y2': float(data.get('y2', 0)),
                'color': str(data.get('color', '#6657E8'))[:16],
                'size': max(1, min(16, int(data.get('size', 3)))),
            }
            await self.append_drawing_stroke(self.room_id, stroke)
            await self.channel_layer.group_send(
                self.group_name,
                {'type': 'drawing_stroke', 'stroke': stroke, 'sender_id': self.user.id},
            )
        elif action == 'clear_drawing':
            await self.clear_drawing_data(self.room_id)
            await self.channel_layer.group_send(
                self.group_name,
                {'type': 'drawing_cleared'},
            )

    async def occupant_joined(self, event):
        await self.send(text_data=json.dumps({
            'event': 'occupant_joined',
            'occupant': event['occupant'],
        }))

    async def occupant_left(self, event):
        await self.send(text_data=json.dumps({
            'event': 'occupant_left',
            'user_id': event['user_id'],
        }))

    async def avatar_moved(self, event):
        await self.send(text_data=json.dumps({
            'event': 'avatar_moved',
            'user_id': event['user_id'],
            'x': event['x'],
            'z': event['z'],
            'rotY': event['rotY'],
        }))

    async def walk_chat_msg(self, event):
        chat = event['chat']
        await self.send(text_data=json.dumps({
            'event': 'walk_chat',
            'id': chat['id'],
            'user_id': chat['user_id'],
            'username': chat['username'],
            'display_name': chat['display_name'],
            'initials': chat['initials'],
            'avatar_url': chat['avatar_url'],
            'message': chat['message'],
            'created_at': chat['created_at'],
        }))

    async def silent_toggled(self, event):
        await self.send(text_data=json.dumps({
            'event': 'silent_toggled',
            'user_id': event['user_id'],
            'silent': event['silent'],
        }))

    async def avatar_emote(self, event):
        await self.send(text_data=json.dumps({
            'event': 'emote',
            'user_id': event['user_id'],
            'emoji': event['emoji'],
            'anim': event.get('anim', ''),
        }))

    async def avatar_anim(self, event):
        await self.send(text_data=json.dumps({
            'event': 'anim',
            'user_id': event['user_id'],
            'anim': event['anim'],
        }))

    async def drawing_stroke(self, event):
        if event['sender_id'] != self.user.id:
            await self.send(text_data=json.dumps({
                'event': 'draw_stroke',
                'stroke': event['stroke'],
            }))

    async def drawing_cleared(self, event):
        await self.send(text_data=json.dumps({'event': 'clear_drawing'}))

    async def access_revoked(self, event):
        if event.get('revoked_user_id') == self.user.id:
            await self.send(text_data=json.dumps({'event': 'access_revoked'}))
            await self.close(code=4003)

    @database_sync_to_async
    def can_enter_room(self, room_id, user_id):
        from accounts.models import User
        from .models import VirtualRoom
        try:
            room = VirtualRoom.objects.select_related('owner').get(id=room_id)
            user = User.objects.get(id=user_id)
        except (VirtualRoom.DoesNotExist, User.DoesNotExist):
            return False
        return room.can_user_enter(user)

    @database_sync_to_async
    def build_occupant_info(self, user_id):
        from accounts.models import User
        user = User.objects.get(id=user_id)
        return {
            'user_id': user.id,
            'username': user.username,
            'display_name': user.get_display_name(),
            'mood_status': user.mood_status,
            'silent': user.silent_hangout_default,
            'avatar_config': user.get_avatar_config(),
            'x': 0.0,
            'z': 1.5,
            'rotY': 0.0,
        }

    @database_sync_to_async
    def append_drawing_stroke(self, room_id, stroke):
        from .models import VirtualRoom
        room = VirtualRoom.objects.get(id=room_id)
        data = list(room.drawing_data or [])
        data.append(stroke)
        if len(data) > 600:
            data = data[-600:]
        room.drawing_data = data
        room.save(update_fields=['drawing_data'])

    @database_sync_to_async
    def clear_drawing_data(self, room_id):
        from .models import VirtualRoom
        VirtualRoom.objects.filter(id=room_id).update(drawing_data=[])

    @database_sync_to_async
    def save_room_chat(self, room_id, user_id, content):
        from accounts.models import User
        from messaging.models import RoomChatMessage
        from .models import VirtualRoom
        room = VirtualRoom.objects.get(id=room_id)
        sender = User.objects.get(id=user_id)
        chat_msg = RoomChatMessage.objects.create(room=room, sender=sender, content=content)
        return chat_msg.to_dict()
