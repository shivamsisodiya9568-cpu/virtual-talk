import secrets
from datetime import timedelta
from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils import timezone


DEFAULT_AVATAR_CONFIG = {
    'preset': 'female_casual',
    'gender': 'female',
    'glb_model': 'michelle',
    'skin_tone': '#F1C27D',
    'hair_style': 'long_straight',
    'hair_color': '#2C222B',
    'face_style': 'warm_smile',
    'outfit_style': 'knit_sweater',
    'outfit_color': '#7657FF',
    'accessory': 'none',
}


class User(AbstractUser):
    MOOD_CHOICES = [
        ('cozy', 'Cozy'),
        ('happy', 'Happy'),
        ('chill', 'Chill'),
        ('focused', 'Focused'),
        ('dreamy', 'Dreamy'),
        ('energetic', 'Energetic'),
        ('celebrating', 'Celebrating'),
    ]

    display_name = models.CharField(max_length=60, blank=True)
    bio = models.TextField(max_length=400, blank=True)
    avatar_image = models.ImageField(upload_to='avatars/', blank=True, null=True)
    birthday = models.DateField(blank=True, null=True)
    mood_status = models.CharField(max_length=20, choices=MOOD_CHOICES, default='cozy')
    mood_note = models.CharField(max_length=120, blank=True)
    is_online = models.BooleanField(default=False)
    last_seen = models.DateTimeField(default=timezone.now)
    silent_hangout_default = models.BooleanField(default=False)
    avatar_config = models.JSONField(default=dict, blank=True)
    invited_by = models.ForeignKey(
        'self',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='invited_users',
    )

    def get_display_name(self):
        return self.display_name.strip() or self.username

    def get_avatar_config(self):
        cfg = dict(DEFAULT_AVATAR_CONFIG)
        if isinstance(self.avatar_config, dict):
            cfg.update(self.avatar_config)
        return cfg

    def is_recently_active(self):
        if self.is_online:
            return True
        if not self.last_seen:
            return False
        return (timezone.now() - self.last_seen) < timedelta(minutes=5)

    def last_seen_display(self):
        if self.is_recently_active():
            return 'Active now'
        if not self.last_seen:
            return 'Offline'
        diff = timezone.now() - self.last_seen
        mins = int(diff.total_seconds() // 60)
        if mins < 60:
            return f'Active {max(1, mins)}m ago'
        hours = mins // 60
        if hours < 24:
            return f'Active {hours}h ago'
        days = hours // 24
        if days < 7:
            return f'Active {days}d ago'
        return f'Last seen {timezone.localtime(self.last_seen).strftime("%b %d")}'

    def is_birthday_today(self):
        if not self.birthday:
            return False
        today = timezone.localdate()
        return self.birthday.month == today.month and self.birthday.day == today.day

    def initials(self):
        name = self.get_display_name()
        parts = name.split()
        if len(parts) >= 2:
            return (parts[0][0] + parts[1][0]).upper()
        return name[:2].upper()

    def __str__(self):
        return f'@{self.username}'


class InviteCode(models.Model):
    code = models.CharField(max_length=24, unique=True, db_index=True)
    created_by = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='created_invites',
    )
    used_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='used_invite',
    )
    is_active = models.BooleanField(default=True)
    max_uses = models.PositiveIntegerField(default=1)
    uses_count = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField(null=True, blank=True)

    @classmethod
    def generate_code(cls):
        return f'VT-{secrets.token_hex(3).upper()}-{secrets.token_hex(2).upper()}'

    def is_valid(self):
        if not self.is_active:
            return False
        if self.uses_count >= self.max_uses:
            return False
        if self.expires_at and timezone.now() > self.expires_at:
            return False
        return True

    def consume(self, user):
        self.uses_count += 1
        self.used_by = user
        if self.uses_count >= self.max_uses:
            self.is_active = False
        self.save(update_fields=['uses_count', 'used_by', 'is_active'])

    def __str__(self):
        return f'{self.code} ({self.uses_count}/{self.max_uses})'
