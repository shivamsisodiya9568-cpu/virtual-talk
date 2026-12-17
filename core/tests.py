import json
from django.test import Client, TestCase
from django.urls import reverse
from accounts.models import InviteCode, User
from friends.models import Block, FriendRequest, Friendship
from messaging.models import Conversation, Message, RoomNote


class VirtualTalkCoreTests(TestCase):
    def setUp(self):
        self.invite = InviteCode.objects.create(code='VT-TEST-0001', max_uses=5)
        self.u1 = User.objects.create_user(username='alice', password='Password123!', email='a@test.com')
        self.u2 = User.objects.create_user(username='bob', password='Password123!', email='b@test.com')
        self.u3 = User.objects.create_user(username='charlie', password='Password123!', email='c@test.com')

    def test_invite_only_signup(self):
        client = Client()
        # Invalid invite fails
        resp = client.post(reverse('accounts:signup'), {
            'username': 'newuser',
            'display_name': 'New User',
            'email': 'new@test.com',
            'invite_code': 'INVALID-CODE',
            'password1': 'StrongPass123!',
            'password2': 'StrongPass123!',
        })
        self.assertEqual(resp.status_code, 200)
        self.assertFalse(User.objects.filter(username='newuser').exists())

        # Valid invite succeeds and creates personal room
        resp = client.post(reverse('accounts:signup'), {
            'username': 'newuser',
            'display_name': 'New User',
            'email': 'new@test.com',
            'invite_code': 'VT-TEST-0001',
            'password1': 'StrongPass123!',
            'password2': 'StrongPass123!',
        })
        self.assertEqual(resp.status_code, 302)
        new_user = User.objects.get(username='newuser')
        self.assertTrue(hasattr(new_user, 'virtual_room'))
        self.assertEqual(InviteCode.objects.filter(created_by=new_user).count(), 3)

    def test_friend_request_and_room_access_lifecycle(self):
        c_alice = Client()
        c_alice.login(username='alice', password='Password123!')
        c_bob = Client()
        c_bob.login(username='bob', password='Password123!')

        # Non-friend cannot enter Bob's room
        resp = c_alice.get(reverse('rooms:visit', args=['bob']))
        self.assertEqual(resp.status_code, 403)

        # Alice sends friend request to Bob
        c_alice.post(reverse('friends:send_request', args=['bob']))
        fr = FriendRequest.objects.get(sender=self.u1, receiver=self.u2)
        self.assertEqual(fr.status, 'pending')

        # Bob accepts -> immediate mutual room access without extra approval
        c_bob.post(reverse('friends:accept_request', args=[fr.id]))
        self.assertTrue(Friendship.are_friends(self.u1, self.u2))
        self.assertEqual(c_alice.get(reverse('rooms:visit', args=['bob'])).status_code, 200)
        self.assertEqual(c_bob.get(reverse('rooms:visit', args=['alice'])).status_code, 200)

        # Removing friend immediately revokes room access
        c_bob.post(reverse('friends:remove_friend', args=['alice']))
        self.assertFalse(Friendship.are_friends(self.u1, self.u2))
        self.assertEqual(c_alice.get(reverse('rooms:visit', args=['bob'])).status_code, 403)

    def test_persistent_messaging_and_offline_room_notes(self):
        Friendship.make_friends(self.u1, self.u2)
        self.u2.is_online = False
        self.u2.save()

        c_alice = Client()
        c_alice.login(username='alice', password='Password123!')

        # Send direct message while Bob is offline
        c_alice.post(reverse('messaging:send_http', args=['bob']), {'content': 'Hey Bob, saved for later!'})
        conv = Conversation.get_or_create_for_users(self.u1, self.u2)
        self.assertEqual(Message.objects.filter(conversation=conv).count(), 1)

        # Leave note in Bob's room messaging area while Bob is offline
        c_alice.post(reverse('messaging:leave_room_note', args=[self.u2.virtual_room.id]), {
            'content': 'Left a cozy note on your desk!'
        })
        self.assertEqual(RoomNote.objects.filter(room=self.u2.virtual_room).count(), 1)

    def test_block_user_revokes_access(self):
        Friendship.make_friends(self.u1, self.u3)
        c_alice = Client()
        c_alice.login(username='alice', password='Password123!')
        c_alice.post(reverse('friends:block_user', args=['charlie']))
        self.assertTrue(Block.is_blocked_either_way(self.u1, self.u3))
        self.assertFalse(Friendship.are_friends(self.u1, self.u3))

    def test_avatar_and_room_customization_api(self):
        c_alice = Client()
        c_alice.login(username='alice', password='Password123!')
        resp = c_alice.post(
            reverse('accounts:api_save_avatar'),
            data=json.dumps({'hair_style': 'curly_bob', 'accessory': 'glasses'}),
            content_type='application/json',
        )
        self.assertEqual(resp.status_code, 200)
        self.u1.refresh_from_db()
        self.assertEqual(self.u1.avatar_config.get('hair_style'), 'curly_bob')

        resp2 = c_alice.post(
            reverse('rooms:api_save_config'),
            data=json.dumps({'title': 'Alice Loft', 'theme': 'sunset_loft'}),
            content_type='application/json',
        )
        self.assertEqual(resp2.status_code, 200)
        self.u1.virtual_room.refresh_from_db()
        self.assertEqual(self.u1.virtual_room.theme, 'sunset_loft')
