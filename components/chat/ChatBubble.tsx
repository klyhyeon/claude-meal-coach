import { View, Text, StyleSheet, Image, Dimensions } from 'react-native';
import { Colors } from '@/constants/Colors';
import { ChatMessage } from '@/types/chat';
import { formatChatTime } from '@/utils/date';
import { getMealPhotoUrl } from '@/services/storage';
import { ChatFeedbackCard } from './ChatFeedbackCard';
import { Config } from '@/constants/Config';

const SCREEN_WIDTH = Dimensions.get('window').width;
const MAX_BUBBLE_WIDTH = SCREEN_WIDTH * 0.72;

interface Props {
  message: ChatMessage;
}

export function ChatBubble({ message }: Props) {
  const isUser = message.role === 'user';
  const time = formatChatTime(message.created_at);

  return (
    <View style={[styles.row, isUser ? styles.rowUser : styles.rowAi]}>
      {!isUser && (
        <View style={styles.avatarContainer}>
          <View style={styles.avatarBg}>
            <Text style={styles.avatar}>🏋️</Text>
          </View>
        </View>
      )}

      <View style={[styles.bubbleArea, isUser && styles.bubbleAreaUser]}>
        {!isUser && (
          <Text style={styles.coachName}>{Config.AI_COACH_NAME}</Text>
        )}

        {/* Images */}
        {message.image_urls.length > 0 && (
          <View style={[styles.imageBubble, isUser ? styles.userBubble : styles.aiBubble]}>
            {message.image_urls.map((url, i) => (
              <Image
                key={i}
                source={{ uri: getMealPhotoUrl(url) }}
                style={styles.photo}
                resizeMode="cover"
              />
            ))}
          </View>
        )}

        {/* Text content */}
        {message.content && (
          <View style={[styles.bubble, isUser ? styles.userBubble : styles.aiBubble]}>
            <Text style={[styles.text, isUser ? styles.userText : styles.aiText]}>
              {message.content}
            </Text>
          </View>
        )}

        {/* AI Feedback Card */}
        {message.feedback && <ChatFeedbackCard feedback={message.feedback} />}

        {/* Time */}
        <Text style={[styles.time, isUser && styles.timeUser]}>{time}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    marginVertical: 3,
    paddingHorizontal: 12,
  },
  rowUser: {
    justifyContent: 'flex-end',
  },
  rowAi: {
    justifyContent: 'flex-start',
  },
  avatarContainer: {
    marginRight: 8,
    marginTop: 2,
  },
  avatarBg: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primaryLight + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatar: {
    fontSize: 20,
  },
  coachName: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 4,
  },
  bubbleArea: {
    maxWidth: MAX_BUBBLE_WIDTH,
    alignItems: 'flex-start',
  },
  bubbleAreaUser: {
    alignItems: 'flex-end',
  },
  bubble: {
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 2,
  },
  userBubble: {
    backgroundColor: Colors.userBubble,
    borderBottomRightRadius: 4,
  },
  aiBubble: {
    backgroundColor: Colors.aiBubble,
    borderBottomLeftRadius: 4,
  },
  imageBubble: {
    borderRadius: 18,
    overflow: 'hidden',
    marginBottom: 4,
  },
  photo: {
    width: MAX_BUBBLE_WIDTH - 4,
    height: 200,
    borderRadius: 14,
  },
  text: {
    fontSize: 15,
    lineHeight: 22,
  },
  userText: {
    color: Colors.userBubbleText,
  },
  aiText: {
    color: Colors.aiBubbleText,
  },
  time: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
  },
  timeUser: {
    textAlign: 'right',
  },
});
