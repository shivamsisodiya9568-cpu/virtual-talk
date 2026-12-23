from django.conf import settings
from django.db import models


class Notification(models.Model):
    TYPE_CHOICES = [
        ('friend_request', 'Friend Request'),
        ('friend_accepted', 'Friend Request Accepted'),
        ('new_message', 'New Message'),
        ('room_entry', 'Friend Entered Room'),
        ('birthday', 'Birthday Celebration'),
        ('room_note', 'Room Guestbook Note'),
        ('social', 'Social Activity'),
    ]

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='notifications',
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='triggered_notifications',
    )
    notif_type = models.CharField(max_length=24, choices=TYPE_CHOICES, default='social')
    title = models.CharField(max_length=120)
    body = models.TextField(max_length=300, blank=True)
    link = models.CharField(max_length=200, blank=True)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def to_dict(self):
        return {
            'id': self.id,
            'notif_type': self.notif_type,
            'title': self.title,
            'body': self.body,
            'link': self.link,
            'is_read': self.is_read,
            'actor_username': self.actor.username if self.actor else None,
            'actor_name': self.actor.get_display_name() if self.actor else 'Virtual Talk',
            'created_at': self.created_at.strftime('%b %d, %H:%M'),
        }

    def __str__(self):
        return f'{self.recipient.username}: {self.title}'


class PushSubscription(models.Model):
    """Stores browser/Android Web Push subscription endpoints per user."""
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='push_subscriptions',
    )
    endpoint = models.URLField(max_length=500, unique=True)
    p256dh = models.CharField(max_length=255)
    auth = models.CharField(max_length=255)
    user_agent = models.CharField(max_length=240, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f'Push({self.user.username})'
