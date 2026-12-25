import json
import re
from channels.db import database_sync_to_async
from channels.testing import WebsocketCommunicator
from django.core import mail
from django.test import Client, TestCase, TransactionTestCase
from django.urls import reverse
from accounts.models import InviteCode, User
from config.asgi import application
from friends.models import Block, FriendRequest, Friendship
from messaging.consumers import ChatConsumer
from messaging.models import Conversation, Message, RoomChatMessage, RoomNote
from notifications.models import PushSubscription
from rooms.consumers import RoomConsumer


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
        # Female avatar selection & persistence
        resp = c_alice.post(
            reverse('accounts:api_save_avatar'),
            data=json.dumps({
                'gender': 'female',
                'glb_model': 'michelle',
                'hair_style': 'curly_bob',
                'accessory': 'glasses',
            }),
            content_type='application/json',
        )
        self.assertEqual(resp.status_code, 200)
        self.u1.refresh_from_db()
        self.assertEqual(self.u1.avatar_config.get('gender'), 'female')
        self.assertEqual(self.u1.avatar_config.get('glb_model'), 'michelle')

        # Male avatar selection & persistence across re-login
        resp_m = c_alice.post(
            reverse('accounts:api_save_avatar'),
            data=json.dumps({
                'gender': 'male',
                'glb_model': 'soldier',
                'hair_style': 'short_wave',
            }),
            content_type='application/json',
        )
        self.assertEqual(resp_m.status_code, 200)
        c_alice.logout()
        c_alice.login(username='alice', password='Password123!')
        self.u1.refresh_from_db()
        self.assertEqual(self.u1.get_avatar_config().get('gender'), 'male')
        self.assertEqual(self.u1.get_avatar_config().get('glb_model'), 'soldier')

        resp2 = c_alice.post(
            reverse('rooms:api_save_config'),
            data=json.dumps({'title': 'Alice Loft', 'theme': 'sunset_loft'}),
            content_type='application/json',
        )
        self.assertEqual(resp2.status_code, 200)
        self.u1.virtual_room.refresh_from_db()
        self.assertEqual(self.u1.virtual_room.theme, 'sunset_loft')

    def test_pwa_manifest_service_worker_offline_and_push_api(self):
        c = Client(HTTP_HOST='localhost')
        # Manifest
        m_resp = c.get(reverse('core:manifest'))
        self.assertEqual(m_resp.status_code, 200)
        self.assertIn('application/manifest+json', m_resp['Content-Type'])
        manifest = json.loads(m_resp.content.decode('utf-8'))
        self.assertEqual(manifest['name'], 'Virtual Talk')
        self.assertEqual(manifest['display'], 'standalone')
        sizes = {ic['sizes'] for ic in manifest['icons']}
        self.assertIn('192x192', sizes)
        self.assertIn('512x512', sizes)

        # Service worker
        sw_resp = c.get(reverse('core:service_worker'))
        self.assertEqual(sw_resp.status_code, 200)
        self.assertEqual(sw_resp['Service-Worker-Allowed'], '/')
        self.assertIn(b'/messages/', sw_resp.content)

        # Offline fallback
        off_resp = c.get(reverse('core:offline'))
        self.assertEqual(off_resp.status_code, 200)

        # Push subscription endpoints
        c.login(username='alice', password='Password123!')
        vapid_resp = c.get(reverse('notifications:push_vapid_key'))
        self.assertEqual(vapid_resp.status_code, 200)

        sub_resp = c.post(
            reverse('notifications:push_subscribe'),
            data=json.dumps({
                'endpoint': 'https://fcm.googleapis.com/fcm/send/test-sub-123',
                'keys': {'p256dh': 'test_p256dh_key', 'auth': 'test_auth_key'},
            }),
            content_type='application/json',
        )
        self.assertEqual(sub_resp.status_code, 200)
        self.assertTrue(PushSubscription.objects.filter(user=self.u1).exists())

        unsub_resp = c.post(
            reverse('notifications:push_unsubscribe'),
            data=json.dumps({'endpoint': 'https://fcm.googleapis.com/fcm/send/test-sub-123'}),
            content_type='application/json',
        )
        self.assertEqual(unsub_resp.status_code, 200)
        self.assertFalse(PushSubscription.objects.filter(user=self.u1).exists())

    def test_add_account_and_switch_account_flows(self):
        c = Client(HTTP_HOST='localhost')
        c.login(username='alice', password='Password123!')

        # Dashboard renders Log Out & Add New Account links
        dash = c.get(reverse('core:dashboard'))
        self.assertEqual(dash.status_code, 200)
        self.assertContains(dash, reverse('accounts:logout'))
        self.assertContains(dash, reverse('accounts:add_account'))
        self.assertContains(dash, reverse('accounts:switch_account'))

        # Add New Account logs out and redirects to signup
        r_add = c.get(reverse('accounts:add_account'))
        self.assertRedirects(r_add, reverse('accounts:signup'))
        self.u1.refresh_from_db()
        self.assertFalse(self.u1.is_online)

        # Switch Account logs out and redirects to login
        c.login(username='alice', password='Password123!')
        r_sw = c.get(reverse('accounts:switch_account'))
        self.assertRedirects(r_sw, reverse('accounts:login'))
        self.u1.refresh_from_db()
        self.assertFalse(self.u1.is_online)


class VirtualTalkWebSocketTests(TransactionTestCase):
    async def test_chat_and_room_websocket_persistence_and_permissions(self):
        alice = await database_sync_to_async(User.objects.create_user)(
            username='ws_alice', password='Password123!', email='wsa@test.com'
        )
        bob = await database_sync_to_async(User.objects.create_user)(
            username='ws_bob', password='Password123!', email='wsb@test.com'
        )
        stranger = await database_sync_to_async(User.objects.create_user)(
            username='ws_stranger', password='Password123!', email='wss@test.com'
        )
        await database_sync_to_async(Friendship.make_friends)(alice, bob)
        conv = await database_sync_to_async(Conversation.get_or_create_for_users)(alice, bob)

        # Direct chat WebSocket: connect, send, persist, and mark_read
        comm_a = WebsocketCommunicator(ChatConsumer.as_asgi(), f'/ws/chat/{conv.id}/')
        comm_a.scope['user'] = alice
        comm_a.scope['url_route'] = {'kwargs': {'conversation_id': str(conv.id)}}
        connected_a, _ = await comm_a.connect()
        self.assertTrue(connected_a)

        comm_b = WebsocketCommunicator(ChatConsumer.as_asgi(), f'/ws/chat/{conv.id}/')
        comm_b.scope['user'] = bob
        comm_b.scope['url_route'] = {'kwargs': {'conversation_id': str(conv.id)}}
        connected_b, _ = await comm_b.connect()
        self.assertTrue(connected_b)
        pres = await comm_a.receive_json_from()
        self.assertEqual(pres['event'], 'presence')

        await comm_a.send_json_to({'action': 'send_message', 'content': 'Hello via WS!'})
        recv_a = await comm_a.receive_json_from()
        recv_b = await comm_b.receive_json_from()
        self.assertEqual(recv_a['event'], 'message')
        self.assertEqual(recv_b['message']['content'], 'Hello via WS!')

        msg_count = await database_sync_to_async(Message.objects.filter(conversation=conv).count)()
        self.assertEqual(msg_count, 1)

        await comm_b.send_json_to({'action': 'mark_read'})
        receipt_a = await comm_a.receive_json_from()
        self.assertEqual(receipt_a['event'], 'read_receipt')

        await comm_a.disconnect()
        _ = await comm_b.receive_json_from()  # presence offline
        await comm_b.disconnect()

        # Room WebSocket: stranger rejected, friend persists RoomChatMessage
        bob_room_id = await database_sync_to_async(lambda: bob.virtual_room.id)()
        comm_stranger = WebsocketCommunicator(RoomConsumer.as_asgi(), f'/ws/room/{bob_room_id}/')
        comm_stranger.scope['user'] = stranger
        comm_stranger.scope['url_route'] = {'kwargs': {'room_id': str(bob_room_id)}}
        connected_s, code_s = await comm_stranger.connect()
        self.assertFalse(connected_s)
        self.assertEqual(code_s, 4003)

        comm_room = WebsocketCommunicator(RoomConsumer.as_asgi(), f'/ws/room/{bob_room_id}/')
        comm_room.scope['user'] = alice
        comm_room.scope['url_route'] = {'kwargs': {'room_id': str(bob_room_id)}}
        connected_r, _ = await comm_room.connect()
        self.assertTrue(connected_r)
        _ = await comm_room.receive_json_from()  # room_state
        _ = await comm_room.receive_json_from()  # occupant_joined

        await comm_room.send_json_to({'action': 'walk_chat', 'message': 'Saved room chat!'})
        room_msg = await comm_room.receive_json_from()
        self.assertEqual(room_msg['event'], 'walk_chat')
        self.assertEqual(room_msg['message'], 'Saved room chat!')
        saved_count = await database_sync_to_async(
            RoomChatMessage.objects.filter(room_id=bob_room_id).count
        )()
        self.assertEqual(saved_count, 1)
        await comm_room.disconnect()

    async def test_instagram_chat_delivery_edit_delete_reactions_replies_and_history(self):
        alice = await database_sync_to_async(User.objects.create_user)(
            username='ig_alice', password='Password123!', email='iga@test.com'
        )
        bob = await database_sync_to_async(User.objects.create_user)(
            username='ig_bob', password='Password123!', email='igb@test.com'
        )
        await database_sync_to_async(Friendship.make_friends)(alice, bob)
        conv = await database_sync_to_async(Conversation.get_or_create_for_users)(alice, bob)

        # Alice sends a message while Bob is offline -> is_delivered=False, is_read=False
        comm_a = WebsocketCommunicator(ChatConsumer.as_asgi(), f'/ws/chat/{conv.id}/')
        comm_a.scope['user'] = alice
        comm_a.scope['url_route'] = {'kwargs': {'conversation_id': str(conv.id)}}
        await comm_a.connect()

        await comm_a.send_json_to({'action': 'send_message', 'content': 'First message'})
        msg1 = (await comm_a.receive_json_from())['message']
        self.assertFalse(msg1['is_delivered'])
        self.assertFalse(msg1['is_read'])

        # Bob connects -> automatically triggers real delivered_receipt + presence
        comm_b = WebsocketCommunicator(ChatConsumer.as_asgi(), f'/ws/chat/{conv.id}/')
        comm_b.scope['user'] = bob
        comm_b.scope['url_route'] = {'kwargs': {'conversation_id': str(conv.id)}}
        await comm_b.connect()
        deliv = await comm_a.receive_json_from()
        deliv_b = await comm_b.receive_json_from()
        self.assertEqual(deliv['event'], 'delivered_receipt')
        self.assertEqual(deliv_b['event'], 'delivered_receipt')
        self.assertIn(msg1['id'], deliv['message_ids'])
        pres = await comm_a.receive_json_from()
        self.assertEqual(pres['event'], 'presence')
        self.assertTrue(pres['is_online'])

        # Typing indicator
        await comm_a.send_json_to({'action': 'typing', 'is_typing': True})
        typ = await comm_b.receive_json_from()
        self.assertEqual(typ['event'], 'typing')
        self.assertTrue(typ['is_typing'])

        # Reply to msg1
        await comm_b.send_json_to({'action': 'send_message', 'content': 'Replying!', 'reply_to_id': msg1['id']})
        reply_a = (await comm_a.receive_json_from())['message']
        reply_b = (await comm_b.receive_json_from())['message']
        self.assertEqual(reply_a['reply_to']['id'], msg1['id'])
        self.assertEqual(reply_b['content'], 'Replying!')

        # Double-tap reaction ❤️
        await comm_b.send_json_to({'action': 'react', 'message_id': msg1['id'], 'emoji': '❤️'})
        react_a = await comm_a.receive_json_from()
        react_b = await comm_b.receive_json_from()
        self.assertEqual(react_a['event'], 'reaction')
        self.assertEqual(react_b['reactions'].get('❤️'), 1)

        # Edit message by sender (Alice)
        await comm_a.send_json_to({'action': 'edit_message', 'message_id': msg1['id'], 'content': 'Edited first'})
        ed_a = await comm_a.receive_json_from()
        ed_b = await comm_b.receive_json_from()
        self.assertEqual(ed_a['event'], 'message_edited')
        self.assertEqual(ed_b['message']['content'], 'Edited first')
        self.assertTrue(ed_b['message']['is_edited'])

        # Delete (unsend) message by sender (Alice)
        await comm_a.send_json_to({'action': 'delete_message', 'message_id': msg1['id']})
        del_a = await comm_a.receive_json_from()
        del_b = await comm_b.receive_json_from()
        self.assertEqual(del_a['event'], 'message_deleted')
        self.assertEqual(del_b['message_id'], msg1['id'])

        await comm_a.disconnect()
        _ = await comm_b.receive_json_from()
        await comm_b.disconnect()

        # Verify history endpoint & inbox persistence after refresh
        def check_http():
            c = Client()
            c.login(username='ig_bob', password='Password123!')
            hist = c.get(reverse('messaging:history', args=['ig_alice']))
            self.assertEqual(hist.status_code, 200)
            payload = json.loads(hist.content.decode('utf-8'))
            self.assertTrue(payload['ok'])
            self.assertEqual(len(payload['messages']), 2)
            self.assertTrue(payload['messages'][0]['is_deleted'])
            self.assertEqual(payload['messages'][1]['content'], 'Replying!')
            inbox_resp = c.get(reverse('messaging:chat', args=['ig_alice']))
            self.assertEqual(inbox_resp.status_code, 200)
            self.assertContains(inbox_resp, 'Replying!')

        await database_sync_to_async(check_http)()
