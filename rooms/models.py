from django.conf import settings
from django.db import models


DEFAULT_FURNITURE_LAYOUT = [
    {'id': 'sofa_1', 'type': 'sofa', 'x': -1.8, 'z': -1.6, 'rot': 0.0, 'color': '#6657E8'},
    {'id': 'table_1', 'type': 'coffee_table', 'x': -1.8, 'z': 0.1, 'rot': 0.0, 'color': '#C89B6E'},
    {'id': 'plant_1', 'type': 'plant', 'x': -4.0, 'z': -3.8, 'rot': 0.0, 'color': '#36B978'},
    {'id': 'plant_2', 'type': 'plant', 'x': 4.0, 'z': -3.8, 'rot': 0.0, 'color': '#36B978'},
    {'id': 'bookshelf_1', 'type': 'bookshelf', 'x': 3.8, 'z': -2.0, 'rot': -1.57, 'color': '#A87C56'},
    {'id': 'lamp_1', 'type': 'floor_lamp', 'x': -3.8, 'z': -1.6, 'rot': 0.0, 'color': '#E8A87C'},
    {'id': 'rug_1', 'type': 'rug', 'x': -1.8, 'z': -0.2, 'rot': 0.0, 'color': '#F0EFF8'},
    {'id': 'easel_1', 'type': 'easel', 'x': 2.8, 'z': 2.4, 'rot': -0.6, 'color': '#E8A87C'},
]


class VirtualRoom(models.Model):
    THEME_CHOICES = [
        ('warm_nordic', 'Warm Nordic'),
        ('sunset_loft', 'Sunset Loft'),
        ('botanical_studio', 'Botanical Studio'),
        ('midnight_lounge', 'Midnight Lounge'),
        ('sakura_tea', 'Sakura Tea Room'),
    ]

    owner = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='virtual_room',
    )
    title = models.CharField(max_length=80, default='My Cozy Room')
    description = models.TextField(max_length=300, blank=True)
    theme = models.CharField(max_length=24, choices=THEME_CHOICES, default='warm_nordic')
    atmosphere_mood = models.CharField(max_length=20, default='cozy')
    furniture_layout = models.JSONField(default=list, blank=True)
    silent_hangout_enabled = models.BooleanField(default=False)
    is_secret_enabled = models.BooleanField(default=False)
    secret_room_name = models.CharField(max_length=80, default='The Secret Attic')
    secret_passcode = models.CharField(max_length=24, blank=True)
    drawing_data = models.JSONField(default=list, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    def get_furniture(self):
        if isinstance(self.furniture_layout, list) and len(self.furniture_layout) > 0:
            return self.furniture_layout
        return list(DEFAULT_FURNITURE_LAYOUT)

    def can_user_enter(self, user):
        if not user or not user.is_authenticated:
            return False
        if user.id == self.owner_id:
            return True
        from friends.models import Block, Friendship
        if Block.is_blocked_either_way(self.owner, user):
            return False
        return Friendship.are_friends(self.owner, user)

    def __str__(self):
        return f'{self.title} (@{self.owner.username})'


class RoomMemory(models.Model):
    """Friendship memories gallery inside a room."""
    room = models.ForeignKey(VirtualRoom, on_delete=models.CASCADE, related_name='memories')
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    title = models.CharField(max_length=80)
    caption = models.TextField(max_length=300, blank=True)
    image = models.ImageField(upload_to='memories/', blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.title} in {self.room.owner.username}'


class GroupQuiz(models.Model):
    room = models.ForeignKey(VirtualRoom, on_delete=models.CASCADE, related_name='quizzes')
    creator = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    title = models.CharField(max_length=100)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return self.title


class QuizQuestion(models.Model):
    quiz = models.ForeignKey(GroupQuiz, on_delete=models.CASCADE, related_name='questions')
    prompt = models.CharField(max_length=240)
    option_a = models.CharField(max_length=100)
    option_b = models.CharField(max_length=100)
    option_c = models.CharField(max_length=100)
    correct_option = models.CharField(
        max_length=1,
        choices=[('A', 'A'), ('B', 'B'), ('C', 'C')],
        default='A',
    )


class QuizAttempt(models.Model):
    quiz = models.ForeignKey(GroupQuiz, on_delete=models.CASCADE, related_name='attempts')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    score = models.PositiveIntegerField(default=0)
    total = models.PositiveIntegerField(default=0)
    completed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-score', '-completed_at']
