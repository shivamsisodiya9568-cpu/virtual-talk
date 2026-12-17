from django.db.models.signals import post_save
from django.dispatch import receiver
from .models import InviteCode, User


@receiver(post_save, sender=User)
def create_user_extras(sender, instance, created, **kwargs):
    if created:
        # Give every new user 3 invite codes to invite friends
        for _ in range(3):
            InviteCode.objects.create(
                code=InviteCode.generate_code(),
                created_by=instance,
            )
        # Create personal 3D virtual room
        from rooms.models import VirtualRoom
        VirtualRoom.objects.get_or_create(
            owner=instance,
            defaults={
                'title': f"{instance.get_display_name()}'s Cozy Room",
                'description': 'Welcome to my personal space on Virtual Talk.',
            },
        )
