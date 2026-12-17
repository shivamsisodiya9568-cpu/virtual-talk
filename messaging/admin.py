from django.contrib import admin
from .models import Conversation, Message, MessageReaction, RoomNote

admin.site.register(Conversation)
admin.site.register(Message)
admin.site.register(MessageReaction)
admin.site.register(RoomNote)
