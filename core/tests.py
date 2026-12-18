import json
import re
from django.core import mail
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

    def test_public_signup_without_invite_and_optional_invite_preservation(self):
        client = Client()
        # Public signup succeeds without any invite code
        resp = client.post(reverse('accounts:signup'), {
            'username': 'newuser',
            'display_name': 'New User',
            'email': 'new@test.com',
            'password1': 'StrongPass123!',
            'password2': 'StrongPass123!',
        })
        self.assertEqual(resp.status_code, 302)
        new_user = User.objects.get(username='newuser')
        self.assertTrue(hasattr(new_user, 'virtual_room'))
        self.assertIsNone(new_user.invited_by)

        # Optional ?code= still preserves invited_by when provided
        client2 = Client()
        self.invite.created_by = self.u1
        self.invite.save()
        resp2 = client2.post(f"{reverse('accounts:signup')}?code=VT-TEST-0001", {
            'username': 'invitedfriend',
            'display_name': 'Invited Friend',
            'email': 'inv@test.com',
            'password1': 'StrongPass123!',
            'password2': 'StrongPass123!',
        })
        self.assertEqual(resp2.status_code, 302)
        inv_user = User.objects.get(username='invitedfriend')
        self.assertEqual(inv_user.invited_by, self.u1)

    def test_login_logout_and_password_reset_flow(self):
        client = Client()
        # Login & session online status
        resp = client.post(reverse('accounts:login'), {'username': 'alice', 'password': 'Password123!'})
        self.assertEqual(resp.status_code, 302)
        self.u1.refresh_from_db()
        self.assertTrue(self.u1.is_online)

        # Logout clears online status
        client.get(reverse('accounts:logout'))
        self.u1.refresh_from_db()
        self.assertFalse(self.u1.is_online)

        # Password reset request sends email with valid token link
        resp_reset = client.post(reverse('accounts:password_reset'), {'email': 'a@test.com'})
        self.assertEqual(resp_reset.status_code, 302)
        self.assertEqual(len(mail.outbox), 1)
        body = mail.outbox[0].body
        match = re.search(r'/accounts/password-reset/([^/]+)/([^/]+)/', body)
        self.assertIsNotNone(match)
        uidb64, token = match.group(1), match.group(2)

        # Follow confirm link (redirects to /set-password/) and set new password
        confirm_url = reverse('accounts:password_reset_confirm', args=[uidb64, token])
        resp_get = client.get(confirm_url, follow=True)
        self.assertEqual(resp_get.status_code, 200)
        resp_post = client.post(resp_get.request['PATH_INFO'], {
            'new_password1': 'NewStrongPass456!',
            'new_password2': 'NewStrongPass456!',
        })
        self.assertEqual(resp_post.status_code, 302)

        # Login succeeds with the new password
        self.assertTrue(client.login(username='alice', password='NewStrongPass456!'))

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
