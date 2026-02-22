import { useRef, useCallback, useEffect } from 'react';
import {
  View,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/Colors';
import { Config } from '@/constants/Config';
import { useAuth } from '@/hooks/useAuth';
import { useChat } from '@/hooks/useChat';
import { ChatBubble } from '@/components/chat/ChatBubble';
import { ChatInput } from '@/components/chat/ChatInput';
import { TypingIndicator } from '@/components/chat/TypingIndicator';
import { ChatMessage } from '@/types/chat';
import { formatDateHeader, isSameDay } from '@/utils/date';

export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { messages, loading, sending, analyzing, error, clearError, sendMessage, loadOlderMessages, refresh } = useChat(user?.id);
  const flatListRef = useRef<FlatList>(null);
  const isNearBottom = useRef(true);
  const isInitialLoad = useRef(true);

  // 탭 전환 시 메시지 새로고침 (인바디 등 다른 탭에서 생성된 메시지 반영)
  useFocusEffect(
    useCallback(() => {
      if (user?.id && !loading) {
        refresh();
      }
    }, [user?.id, loading])
  );

  const handleSend = useCallback(
    (text: string, images: string[]) => {
      isNearBottom.current = true;
      sendMessage(text, images);
    },
    [sendMessage]
  );

  // messages가 변경될 때 bottom 근처이면 스크롤
  useEffect(() => {
    if (isNearBottom.current && messages.length > 0) {
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [messages.length]);

  const handleScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
    const distanceFromBottom = contentSize.height - layoutMeasurement.height - contentOffset.y;
    isNearBottom.current = distanceFromBottom < 150;
  }, []);

  const renderItem = useCallback(
    ({ item, index }: { item: ChatMessage; index: number }) => {
      const showDateHeader =
        index === 0 ||
        !isSameDay(messages[index - 1].created_at, item.created_at);

      return (
        <>
          {showDateHeader && (
            <View style={styles.dateHeader}>
              <Text style={styles.dateHeaderText}>
                {formatDateHeader(item.created_at)}
              </Text>
            </View>
          )}
          <ChatBubble message={item} />
        </>
      );
    },
    [messages]
  );

  if (loading) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <View style={styles.headerAvatarBg}>
            <Text style={styles.headerEmoji}>🏋️</Text>
          </View>
          <View>
            <Text style={styles.headerTitle}>{Config.AI_COACH_NAME}</Text>
            <Text style={styles.headerSubtitle}>식단 관리 코치</Text>
          </View>
        </View>
      </View>

      {/* Messages */}
      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        style={styles.messageList}
        contentContainerStyle={styles.messageListContent}
        onContentSizeChange={() => {
          if (isInitialLoad.current || isNearBottom.current) {
            flatListRef.current?.scrollToEnd({ animated: !isInitialLoad.current });
            isInitialLoad.current = false;
          }
        }}
        onScroll={handleScroll}
        scrollEventThrottle={100}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconBg}>
              <Ionicons name="restaurant" size={36} color={Colors.primary} />
            </View>
            <Text style={styles.emptyTitle}>안녕하세요!</Text>
            <Text style={styles.emptyText}>
              오늘 드신 식사 사진이나 메뉴를{'\n'}보내주시면 분석해드릴게요!
            </Text>
          </View>
        }
        ListFooterComponent={analyzing ? <TypingIndicator /> : null}
      />

      {/* Error banner */}
      {error && (
        <TouchableOpacity style={styles.errorBanner} onPress={clearError}>
          <Ionicons name="alert-circle" size={16} color={Colors.error} style={{ marginRight: 8 }} />
          <Text style={styles.errorText}>{error}</Text>
          <Ionicons name="close" size={16} color={Colors.error} />
        </TouchableOpacity>
      )}

      {/* Input */}
      <ChatInput onSend={handleSend} disabled={sending || analyzing} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.chatBackground,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.chatBackground,
  },
  header: {
    backgroundColor: Colors.headerBackground,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.headerBorder,
    ...Colors.shadow.light,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerAvatarBg: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerEmoji: {
    fontSize: 22,
  },
  headerTitle: {
    fontSize: 16,
    fontFamily: 'NotoSansKR_700Bold',
    color: Colors.headerText,
  },
  headerSubtitle: {
    fontSize: 12,
    fontFamily: 'NotoSansKR_400Regular',
    color: Colors.textMuted,
    marginTop: 1,
  },
  messageList: {
    flex: 1,
  },
  messageListContent: {
    paddingVertical: 10,
  },
  dateHeader: {
    alignItems: 'center',
    marginVertical: 14,
  },
  dateHeaderText: {
    backgroundColor: Colors.primarySoft,
    color: Colors.primaryDark,
    fontSize: 12,
    fontFamily: 'NotoSansKR_500Medium',
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 12,
    overflow: 'hidden',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 120,
  },
  emptyIconBg: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: Colors.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 22,
    fontFamily: 'NotoSansKR_700Bold',
    color: Colors.text,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 15,
    fontFamily: 'NotoSansKR_400Regular',
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 23,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.errorSoft,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#FECACA',
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'NotoSansKR_400Regular',
    color: Colors.error,
    marginRight: 8,
  },
});
