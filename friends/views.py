from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.db.models import Q
from django.shortcuts import get_object_or_404, redirect, render
from django.views.decorators.http import require_POST
from accounts.models import User
from notifications.services import create_notification
from .models import Block, FriendRequest, Friendship, UserReport


@login_required
def friends_list_view(request):
    friends = Friendship.friends_of(request.user)
    incoming = FriendRequest.objects.filter(
        receiver=request.user, status='pending'
    ).select_related('sender')
    outgoing = FriendRequest.objects.filter(
        sender=request.user, status='pending'
    ).select_related('receiver')
    blocked = Block.objects.filter(blocker=request.user).select_related('blocked')

    return render(request, 'friends/friends_list.html', {
        'friends': friends,
        'incoming_requests': incoming,
        'outgoing_requests': outgoing,
        'blocked_users': blocked,
    })


@login_required
@require_POST
def send_friend_request_view(request, username):
    target = get_object_or_404(User, username=username)
    if target == request.user:
        messages.error(request, 'You cannot add yourself as a friend.')
        return redirect('friends:list')

    if Block.is_blocked_either_way(request.user, target):
        messages.error(request, 'Unable to send friend request.')
        return redirect('friends:list')

    if Friendship.are_friends(request.user, target):
        messages.info(request, f'You and {target.get_display_name()} are already friends.')
        return redirect('friends:list')

    # If target already sent us a pending request, accept it immediately!
    reverse_req = FriendRequest.objects.filter(
        sender=target, receiver=request.user, status='pending'
    ).first()
    if reverse_req:
        reverse_req.accept()
        create_notification(
            recipient=target,
            actor=request.user,
            notif_type='friend_accepted',
            title='Friend request accepted!',
            body=f'{request.user.get_display_name()} accepted your friend request. You can now visit each other’s rooms.',
            link=f'/rooms/visit/{request.user.username}/',
        )
        messages.success(request, f'You and {target.get_display_name()} are now friends!')
        return redirect('friends:list')

    note = request.POST.get('message', '').strip()[:160]
    req, created = FriendRequest.objects.get_or_create(
        sender=request.user,
        receiver=target,
        defaults={'status': 'pending', 'message': note},
    )
    if not created:
        req.status = 'pending'
        req.message = note
        req.save(update_fields=['status', 'message', 'updated_at'])

    create_notification(
        recipient=target,
        actor=request.user,
        notif_type='friend_request',
        title='New friend request',
        body=f'{request.user.get_display_name()} wants to connect with you on Virtual Talk.',
        link='/friends/',
    )
    messages.success(request, f'Friend request sent to {target.get_display_name()}!')
    return redirect(request.META.get('HTTP_REFERER') or 'friends:list')


@login_required
@require_POST
def accept_friend_request_view(request, request_id):
    req = get_object_or_404(FriendRequest, id=request_id, receiver=request.user, status='pending')
    req.accept()
    create_notification(
        recipient=req.sender,
        actor=request.user,
        notif_type='friend_accepted',
        title='Friend request accepted!',
        body=f'{request.user.get_display_name()} accepted your friend request. You can enter their room anytime!',
        link=f'/rooms/visit/{request.user.username}/',
    )
    messages.success(request, f'You are now friends with {req.sender.get_display_name()}!')
    return redirect('friends:list')


@login_required
@require_POST
def reject_friend_request_view(request, request_id):
    req = get_object_or_404(FriendRequest, id=request_id, receiver=request.user, status='pending')
    req.reject()
    messages.info(request, 'Friend request declined.')
    return redirect('friends:list')


@login_required
@require_POST
def remove_friend_view(request, username):
    target = get_object_or_404(User, username=username)
    Friendship.remove_friends(request.user, target)
    FriendRequest.objects.filter(
        Q(sender=request.user, receiver=target) | Q(sender=target, receiver=request.user)
    ).delete()
    # Immediately revoke any active 3D room presence via Channels
    from asgiref.sync import async_to_sync
    from channels.layers import get_channel_layer
    channel_layer = get_channel_layer()
    if channel_layer:
        for owner, guest in ((request.user, target), (target, request.user)):
            if hasattr(owner, 'virtual_room'):
                async_to_sync(channel_layer.group_send)(
                    f'room_{owner.virtual_room.id}',
                    {
                        'type': 'access_revoked',
                        'revoked_user_id': guest.id,
                    },
                )
    messages.info(request, f'Removed {target.get_display_name()} from your friends.')
    return redirect('friends:list')


@login_required
@require_POST
def block_user_view(request, username):
    target = get_object_or_404(User, username=username)
    if target == request.user:
        return redirect('friends:list')
    Block.objects.get_or_create(blocker=request.user, blocked=target)
    Friendship.remove_friends(request.user, target)
    FriendRequest.objects.filter(
        Q(sender=request.user, receiver=target) | Q(sender=target, receiver=request.user)
    ).delete()
    messages.info(request, f'Blocked @{target.username}.')
    return redirect('friends:list')


@login_required
@require_POST
def unblock_user_view(request, username):
    target = get_object_or_404(User, username=username)
    Block.objects.filter(blocker=request.user, blocked=target).delete()
    messages.success(request, f'Unblocked @{target.username}.')
    return redirect('friends:list')


@login_required
@require_POST
def report_user_view(request, username):
    target = get_object_or_404(User, username=username)
    reason = request.POST.get('reason', 'other')
    valid_reasons = {c[0] for c in UserReport.REASON_CHOICES}
    if reason not in valid_reasons:
        reason = 'other'
    details = request.POST.get('details', '').strip()[:500]
    UserReport.objects.create(
        reporter=request.user,
        reported_user=target,
        reason=reason,
        details=details,
    )
    messages.success(request, f'Report submitted for @{target.username}. Thank you for keeping Virtual Talk safe.')
    return redirect(request.META.get('HTTP_REFERER') or 'friends:list')
