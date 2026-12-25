from django.conf import settings
from django.db import models
from django.db.models import Q


class Conversation(models.Model):
    user1 = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='conversations_as_user1',
    )
    user2 = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='conversations_as_user2',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('user1', 'user2')
        ordering = ['-updated_at']

    @classmethod
    def get_or_create_for_users(cls, a, b):
        u1, u2 = (a, b) if a.id < b.id else (b, a)
        obj, _ = cls.objects.get_or_create(user1=u1, user2=u2)
        return obj

    def other_user(self, me):
        return self.user2 if self.user1_id == me.id else self.user1

    def unread_count_for(self, me):
        return self.messages.filter(is_read=False).exclude(sender=me).count()

    def last_message(self):
        return self.messages.order_by('-created_at').first()

    def __str__(self):
        return f'Chat: {self.user1.username} & {self.user2.username}'


class Message(models.Model):
    conversation = models.ForeignKey(
        Conversation,
        on_delete=models.CASCADE,
        related_name='messages',
    )
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='sent_messages',
    )
    reply_to = models.ForeignKey(
        'self',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='replies',
    )
    content = models.TextField(max_length=2000, blank=True)
    image = models.ImageField(upload_to='chat_images/', blank=True, null=True)
    is_delivered = models.BooleanField(default=False)
    delivered_at = models.DateTimeField(null=True, blank=True)
    is_read = models.BooleanField(default=False)
    read_at = models.DateTimeField(null=True, blank=True)
    is_edited = models.BooleanField(default=False)
    edited_at = models.DateTimeField(null=True, blank=True)
    is_deleted = models.BooleanField(default=False)
    deleted_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']

    def reaction_summary(self):
        counts = {}
        for r in self.reactions.all():
            counts[r.emoji] = counts.get(r.emoji, 0) + 1
        return counts

    def to_dict(self):
        reply_data = None
        if self.reply_to:
            reply_content = 'Message unsent' if self.reply_to.is_deleted else (self.reply_to.content or '📷 Image')
            reply_data = {
                'id': self.reply_to.id,
                'sender_name': self.reply_to.sender.get_display_name(),
                'content': reply_content[:80],
            }
        return {
            'id': self.id,
            'conversation_id': self.conversation_id,
            'sender_id': self.sender_id,
            'sender_username': self.sender.username,
            'sender_name': self.sender.get_display_name(),
            'sender_initials': self.sender.initials(),
            'sender_avatar_url': self.sender.avatar_image.url if self.sender.avatar_image else '',
            'content': '' if self.is_deleted else self.content,
            'image_url': '' if (self.is_deleted or not self.image) else self.image.url,
            'reply_to': reply_data,
            'is_delivered': self.is_delivered,
            'is_read': self.is_read,
            'is_edited': self.is_edited,
            'is_deleted': self.is_deleted,
            'created_at': self.created_at.strftime('%H:%M'),
            'reactions': {} if self.is_deleted else self.reaction_summary(),
        }

    def __str__(self):
        return f'{self.sender.username}: {self.content[:30]}'


class MessageReaction(models.Model):
    message = models.ForeignKey(
        Message,
        on_delete=models.CASCADE,
        related_name='reactions',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='message_reactions',
    )
    emoji = models.CharField(max_length=16)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('message', 'user', 'emoji')


class RoomNote(models.Model):
    """Persistent message left in a room owner's messaging area (works even when owner is offline)."""
    room = models.ForeignKey(
        'rooms.VirtualRoom',
        on_delete=models.CASCADE,
        related_name='notes',
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='room_notes_written',
    )
    content = models.TextField(max_length=500)
    is_read_by_owner = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'Note by {self.author.username} in {self.room.owner.username} room'


class RoomChatMessage(models.Model):
    """Persistent common group chat messages inside a 3D virtual room."""
    room = models.ForeignKey(
        'rooms.VirtualRoom',
        on_delete=models.CASCADE,
        related_name='chat_messages',
    )
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='room_chat_messages',
    )
    content = models.TextField(max_length=500)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.sender_id,
            'username': self.sender.username,
            'display_name': self.sender.get_display_name(),
            'initials': self.sender.initials(),
            'avatar_url': self.sender.avatar_image.url if self.sender.avatar_image else '',
            'message': self.content,
            'created_at': self.created_at.strftime('%H:%M'),
        }

    def __str__(self):
        return f'RoomChat({self.room_id}) {self.sender.username}: {self.content[:30]}'
