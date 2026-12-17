from django.core.management.base import BaseCommand
from django.utils import timezone
from accounts.models import InviteCode, User
from friends.models import Friendship
from messaging.models import Conversation, Message, RoomNote
from rooms.models import GroupQuiz, QuizQuestion


class Command(BaseCommand):
    help = 'Seed demo users, invite codes, friendships, rooms, and messages for Virtual Talk.'

    def handle(self, *args, **options):
        for code in ('VT-WELCOME-2026', 'VT-COZY-ROOM', 'VT-FRIENDS-01'):
            InviteCode.objects.get_or_create(
                code=code,
                defaults={'max_uses': 25, 'is_active': True},
            )

        aria, _ = User.objects.get_or_create(
            username='aria',
            defaults={
                'display_name': 'Aria Chen',
                'email': 'aria@virtualtalk.local',
                'bio': 'Architect, lo-fi listener, and indoor plant collector.',
                'mood_status': 'cozy',
                'mood_note': 'Sipping matcha in the sunroom',
                'is_online': True,
                'avatar_config': {
                    'preset': 'cozy_classic',
                    'skin_tone': '#F1C27D',
                    'hair_style': 'long_straight',
                    'hair_color': '#2C222B',
                    'face_style': 'warm_smile',
                    'outfit_style': 'knit_sweater',
                    'outfit_color': '#6657E8',
                    'accessory': 'glasses',
                },
            },
        )
        aria.set_password('VirtualTalk123!')
        aria.save()

        liam, _ = User.objects.get_or_create(
            username='liam',
            defaults={
                'display_name': 'Liam Brooks',
                'email': 'liam@virtualtalk.local',
                'bio': 'Weekend photographer and board game enthusiast.',
                'mood_status': 'chill',
                'mood_note': 'Editing film photos',
                'is_online': True,
                'birthday': timezone.localdate(),
                'avatar_config': {
                    'preset': 'creative_studio',
                    'skin_tone': '#C68642',
                    'hair_style': 'short_wave',
                    'hair_color': '#1B1418',
                    'face_style': 'cheerful',
                    'outfit_style': 'hoodie',
                    'outfit_color': '#E8A87C',
                    'accessory': 'headphones',
                },
            },
        )
        liam.set_password('VirtualTalk123!')
        liam.save()

        maya, _ = User.objects.get_or_create(
            username='maya',
            defaults={
                'display_name': 'Maya Patel',
                'email': 'maya@virtualtalk.local',
                'bio': 'Bookworm, tea brewer, and cozy room designer.',
                'mood_status': 'dreamy',
                'mood_note': 'Reading by the window',
                'is_online': False,
                'avatar_config': {
                    'preset': 'evening_lounge',
                    'skin_tone': '#8D5524',
                    'hair_style': 'bun_updo',
                    'hair_color': '#241C1B',
                    'face_style': 'calm_serene',
                    'outfit_style': 'cardigan',
                    'outfit_color': '#A78BFA',
                    'accessory': 'scarf',
                },
            },
        )
        maya.set_password('VirtualTalk123!')
        maya.save()

        Friendship.make_friends(aria, liam)
        Friendship.make_friends(aria, maya)
        Friendship.make_friends(liam, maya)

        conv = Conversation.get_or_create_for_users(aria, liam)
        if conv.messages.count() == 0:
            Message.objects.create(
                conversation=conv,
                sender=liam,
                content='Hey Aria! Just redecorated my loft — drop by anytime!',
            )
            Message.objects.create(
                conversation=conv,
                sender=aria,
                content='Love the new warm lighting! Heading over in a minute.',
                is_read=True,
            )

        aria_room = aria.virtual_room
        aria_room.theme = 'warm_nordic'
        aria_room.title = "Aria's Sunlit Studio"
        aria_room.save()

        if aria_room.notes.count() == 0:
            RoomNote.objects.create(
                room=aria_room,
                author=maya,
                content='Left you a little note while you were away — your plants look so cozy!',
            )

        if aria_room.quizzes.count() == 0:
            quiz = GroupQuiz.objects.create(
                room=aria_room,
                creator=aria,
                title='Cozy Hangout Trivia',
            )
            QuizQuestion.objects.create(
                quiz=quiz,
                prompt='What is the best drink for a rainy afternoon hangout?',
                option_a='Warm Matcha Latte',
                option_b='Iced Espresso',
                option_c='Sparkling Water',
                correct_option='A',
            )

        self.stdout.write(self.style.SUCCESS(
            'Seeded demo data! Invite codes: VT-WELCOME-2026, VT-COZY-ROOM, VT-FRIENDS-01 | Demo users: aria, liam, maya (password: VirtualTalk123!)'
        ))
