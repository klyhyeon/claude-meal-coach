import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  Dimensions,
  ActivityIndicator,
  TouchableOpacity,
  Modal,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/Colors';
import { ChatMessage } from '@/types/chat';
import { formatChatTime } from '@/utils/date';
import { getMealPhotoUrl } from '@/services/storage';
import { ChatFeedbackCard } from './ChatFeedbackCard';
import { Config } from '@/constants/Config';

const SCREEN_WIDTH = Dimensions.get('window').width;
const SCREEN_HEIGHT = Dimensions.get('window').height;
const MAX_BUBBLE_WIDTH = SCREEN_WIDTH * 0.72;
const PHOTO_WIDTH = SCREEN_WIDTH * 0.5;
const PHOTO_HEIGHT = PHOTO_WIDTH * 1.3;

function MealPhoto({ path, onPress }: { path: string; onPress: (uri: string) => void }) {
  const [uri, setUri] = useState<string | null>(null);

  useEffect(() => {
    getMealPhotoUrl(path).then(setUri).catch(() => setUri(null));
  }, [path]);

  if (!uri) {
    return (
      <View style={[styles.photo, styles.photoPlaceholder]}>
        <ActivityIndicator size="small" color={Colors.textMuted} />
      </View>
    );
  }

  return (
    <TouchableOpacity activeOpacity={0.85} onPress={() => onPress(uri)}>
      <Image
        source={{ uri }}
        style={styles.photo}
        resizeMode="cover"
      />
    </TouchableOpacity>
  );
}

interface Props {
  message: ChatMessage;
}

export function ChatBubble({ message }: Props) {
  const isUser = message.role === 'user';
  const time = formatChatTime(message.created_at);
  const [viewerUri, setViewerUri] = useState<string | null>(null);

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
            {message.image_urls.map((path, i) => (
              <MealPhoto key={i} path={path} onPress={setViewerUri} />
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

      {/* Full-screen image viewer */}
      <Modal visible={!!viewerUri} transparent animationType="fade">
        <StatusBar barStyle="light-content" />
        <View style={styles.modalBackdrop}>
          <TouchableOpacity
            style={styles.modalClose}
            onPress={() => setViewerUri(null)}
          >
            <Ionicons name="close" size={28} color="#fff" />
          </TouchableOpacity>
          {viewerUri && (
            <Image
              source={{ uri: viewerUri }}
              style={styles.modalImage}
              resizeMode="contain"
            />
          )}
        </View>
      </Modal>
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
    fontFamily: 'NotoSansKR_600SemiBold',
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
    width: PHOTO_WIDTH,
    height: PHOTO_HEIGHT,
    borderRadius: 14,
  },
  photoPlaceholder: {
    backgroundColor: Colors.divider,
    justifyContent: 'center',
    alignItems: 'center',
  },
  text: {
    fontSize: 15,
    fontFamily: 'NotoSansKR_400Regular',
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
    fontFamily: 'NotoSansKR_400Regular',
    color: Colors.textMuted,
    marginTop: 2,
  },
  timeUser: {
    textAlign: 'right',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalClose: {
    position: 'absolute',
    top: 56,
    right: 20,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalImage: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT * 0.75,
  },
});
