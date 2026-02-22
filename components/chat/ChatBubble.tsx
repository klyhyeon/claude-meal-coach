import { useState, useEffect, useCallback, useRef, memo } from 'react';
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
  ScrollView,
  NativeSyntheticEvent,
  NativeScrollEvent,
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

export const ChatBubble = memo(function ChatBubble({ message }: Props) {
  const isUser = message.role === 'user';
  const time = formatChatTime(message.created_at);
  const [viewerIndex, setViewerIndex] = useState(-1);
  const [resolvedUris, setResolvedUris] = useState<(string | null)[]>([]);
  const [modalActiveIndex, setModalActiveIndex] = useState(0);
  const scrollRef = useRef<ScrollView>(null);

  // 모든 이미지 URL을 미리 resolve (모달 스와이프용)
  useEffect(() => {
    if (message.image_urls.length === 0) return;
    const uris: (string | null)[] = new Array(message.image_urls.length).fill(null);
    message.image_urls.forEach((path, i) => {
      getMealPhotoUrl(path)
        .then((url) => {
          uris[i] = url;
          setResolvedUris([...uris]);
        })
        .catch(() => {});
    });
  }, [message.image_urls]);

  const openViewer = useCallback((uri: string) => {
    const idx = resolvedUris.indexOf(uri);
    setViewerIndex(idx >= 0 ? idx : 0);
    setModalActiveIndex(idx >= 0 ? idx : 0);
  }, [resolvedUris]);

  const handleModalScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    setModalActiveIndex(index);
  }, []);

  const showViewer = viewerIndex >= 0;
  const imageCount = message.image_urls.length;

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

        {/* Images - 썸네일은 세로 쌓기 */}
        {imageCount > 0 && (
          <View style={[styles.imageBubble, isUser ? styles.userBubble : styles.aiBubble]}>
            {message.image_urls.map((path, i) => (
              <MealPhoto key={i} path={path} onPress={openViewer} />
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

      {/* Full-screen image viewer with swipe */}
      <Modal visible={showViewer} transparent animationType="fade">
        <StatusBar barStyle="light-content" />
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setViewerIndex(-1)}
        >
          <TouchableOpacity
            style={styles.modalClose}
            onPress={() => setViewerIndex(-1)}
          >
            <Ionicons name="close" size={28} color="#fff" />
          </TouchableOpacity>

          {/* 페이지 카운터 */}
          {imageCount > 1 && (
            <View style={styles.modalCounter}>
              <Text style={styles.modalCounterText}>
                {modalActiveIndex + 1} / {imageCount}
              </Text>
            </View>
          )}

          <ScrollView
            ref={scrollRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={handleModalScroll}
            scrollEventThrottle={100}
            contentOffset={{ x: viewerIndex * SCREEN_WIDTH, y: 0 }}
          >
            {resolvedUris.map((uri, i) => (
              <View key={i} style={styles.modalPage}>
                {uri ? (
                  <Image
                    source={{ uri }}
                    style={styles.modalImage}
                    resizeMode="contain"
                  />
                ) : (
                  <ActivityIndicator size="large" color="#fff" />
                )}
              </View>
            ))}
          </ScrollView>
        </TouchableOpacity>
      </Modal>
    </View>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    marginVertical: 4,
    paddingHorizontal: 14,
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
    backgroundColor: Colors.primarySoft,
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
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 2,
  },
  userBubble: {
    backgroundColor: Colors.userBubble,
    borderBottomRightRadius: 6,
  },
  aiBubble: {
    backgroundColor: Colors.aiBubble,
    borderBottomLeftRadius: 6,
  },
  imageBubble: {
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 4,
  },
  photo: {
    width: PHOTO_WIDTH,
    height: PHOTO_HEIGHT,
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
    marginTop: 3,
  },
  timeUser: {
    textAlign: 'right',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.94)',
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
    backgroundColor: 'rgba(255,255,255,0.12)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCounter: {
    position: 'absolute',
    top: 62,
    left: 0,
    right: 0,
    zIndex: 10,
    alignItems: 'center',
  },
  modalCounterText: {
    color: '#fff',
    fontSize: 15,
    fontFamily: 'NotoSansKR_500Medium',
  },
  modalPage: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalImage: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT * 0.75,
  },
});
