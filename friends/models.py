from django.conf import settings
from django.db import models, transaction
from django.db.models import Q


class Friendship(models.Model):
    """Canonical undirected friendship stored with user1.id < user2.id."""
    user1 = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='friendships_as_user1',
    )
    user2 = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='friendships_as_user2',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('user1', 'user2')

    @classmethod
    def normalize_pair(cls, a, b):
        return (a, b) if a.id < b.id else (b, a)

    @classmethod
    def are_friends(cls, a, b):
        if not a or not b or a.id == b.id:
            return False
        u1, u2 = cls.normalize_pair(a, b)
        return cls.objects.filter(user1=u1, user2=u2).exists()

    @classmethod
    def make_friends(cls, a, b):
        u1, u2 = cls.normalize_pair(a, b)
        obj, _ = cls.objects.get_or_create(user1=u1, user2=u2)
        return obj

    @classmethod
    def remove_friends(cls, a, b):
        u1, u2 = cls.normalize_pair(a, b)
        cls.objects.filter(user1=u1, user2=u2).delete()

    @classmethod
    def friends_of(cls, user):
        from accounts.models import User
        pairs = cls.objects.filter(Q(user1=user) | Q(user2=user)).values_list('user1_id', 'user2_id')
        friend_ids = [u2 if u1 == user.id else u1 for u1, u2 in pairs]
        return User.objects.filter(id__in=friend_ids).order_by('-is_online', 'username')

    def __str__(self):
        return f'{self.user1.username} <-> {self.user2.username}'


class FriendRequest(models.Model):
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('accepted', 'Accepted'),
        ('rejected', 'Rejected'),
    ]

    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='sent_friend_requests',
    )
    receiver = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='received_friend_requests',
    )
    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default='pending')
    message = models.CharField(max_length=160, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('sender', 'receiver')
        ordering = ['-created_at']

    @transaction.atomic
    def accept(self):
        self.status = 'accepted'
        self.save(update_fields=['status', 'updated_at'])
        Friendship.make_friends(self.sender, self.receiver)

    def reject(self):
        self.status = 'rejected'
        self.save(update_fields=['status', 'updated_at'])

    def __str__(self):
        return f'{self.sender.username} -> {self.receiver.username} ({self.status})'


class Block(models.Model):
    blocker = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='blocks_given',
    )
    blocked = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='blocks_received',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('blocker', 'blocked')

    @classmethod
    def is_blocked_either_way(cls, a, b):
        if not a or not b:
            return False
        return cls.objects.filter(
            Q(blocker=a, blocked=b) | Q(blocker=b, blocked=a)
        ).exists()

    def __str__(self):
        return f'{self.blocker.username} blocked {self.blocked.username}'


class UserReport(models.Model):
    REASON_CHOICES = [
        ('spam', 'Spam or unwanted contact'),
        ('harassment', 'Harassment or unkind behavior'),
        ('inappropriate', 'Inappropriate content'),
        ('impersonation', 'Impersonation'),
        ('other', 'Other'),
    ]

    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='reports_filed',
    )
    reported_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='reports_against',
    )
    reason = models.CharField(max_length=24, choices=REASON_CHOICES)
    details = models.TextField(max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    resolved = models.BooleanField(default=False)

    def __str__(self):
        return f'Report by {self.reporter.username} on {self.reported_user.username}'
