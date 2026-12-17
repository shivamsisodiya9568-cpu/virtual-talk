from django.contrib import admin
from .models import Block, FriendRequest, Friendship, UserReport

admin.site.register(Friendship)
admin.site.register(FriendRequest)
admin.site.register(Block)
admin.site.register(UserReport)
