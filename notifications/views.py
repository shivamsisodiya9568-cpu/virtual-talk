from django.contrib.auth.decorators import login_required
from django.http import JsonResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.views.decorators.http import require_POST
from .models import Notification


@login_required
def notifications_center_view(request):
    items = Notification.objects.filter(recipient=request.user).select_related('actor')[:60]
    unread_count = Notification.objects.filter(recipient=request.user, is_read=False).count()
    return render(request, 'notifications/center.html', {
        'notifications_list': items,
        'unread_notifications': unread_count,
    })


@login_required
@require_POST
def mark_read_view(request, notif_id):
    notif = get_object_or_404(Notification, id=notif_id, recipient=request.user)
    notif.is_read = True
    notif.save(update_fields=['is_read'])
    if request.headers.get('X-Requested-With') == 'XMLHttpRequest':
        return JsonResponse({'ok': True})
    if notif.link:
        return redirect(notif.link)
    return redirect('notifications:center')


@login_required
@require_POST
def mark_all_read_view(request):
    Notification.objects.filter(recipient=request.user, is_read=False).update(is_read=True)
    if request.headers.get('X-Requested-With') == 'XMLHttpRequest':
        return JsonResponse({'ok': True})
    return redirect('notifications:center')
