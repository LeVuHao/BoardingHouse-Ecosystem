import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { propertyApi } from '../../api';
import { useAuth } from '../../context/AuthContext';
import CustomButton from '../../components/CustomButton';
import { formatVnd } from '../../components/RoomCard';
import { COLORS, SIZES } from '../../constants/theme';

const { width } = Dimensions.get('window');
const FALLBACK_IMG =
  'https://images.unsplash.com/photo-1522770179533-24471fcdba45?auto=format&fit=crop&w=600&q=80';

export const RoomDetailScreen = ({ route, navigation }) => {
  const { roomId } = route.params || {};
  const { user } = useAuth();
  const [room, setRoom] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [requesting, setRequesting] = useState(false);

  useEffect(() => {
    const fetchDetail = async () => {
      try {
        const roomRes = await propertyApi.getRoomDetail(roomId);
        const roomData = roomRes?.data || roomRes;
        setRoom(roomData);
        if (roomData?.postId) {
          try {
            const revRes = await propertyApi.getPostReviews(roomData.postId);
            const rList = revRes?.data || revRes || [];
            setReviews(Array.isArray(rList) ? rList : []);
          } catch {
            // Bỏ qua nếu chưa có đánh giá
          }
        }
      } catch (error) {
        Alert.alert('Lỗi', 'Không thể tải thông tin phòng này.');
        navigation.goBack();
      } finally {
        setLoading(false);
      }
    };

    if (roomId) fetchDetail();
  }, [roomId]);

  const handleRequestRental = () => {
    Alert.alert(
      'Xác nhận thuê phòng',
      `Gửi yêu cầu thuê Phòng ${room?.roomNumber || room?.id} (${room?.propertyTitle || 'Roomily'}) đến chủ trọ?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Gửi Yêu Cầu',
          onPress: async () => {
            try {
              setRequesting(true);
              await propertyApi.createRentalRequest({
                roomId: room?.id,
                senderName: user?.fullName || 'Khách thuê Mobile',
                senderPhone: user?.phoneNumber || '',
                durationMonths: 6,
                note: 'Gửi yêu cầu thuê từ Roomily Mobile',
              });
              Alert.alert(
                'Đã gửi yêu cầu 🎉',
                'Yêu cầu thuê phòng đã chuyển đến chủ trọ. Khi được duyệt, hợp đồng sẽ hiển thị trong mục Trọ của tôi!'
              );
            } catch (err) {
              Alert.alert('Thông báo', err.message || 'Gửi yêu cầu thuê phòng thất bại.');
            } finally {
              setRequesting(false);
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const images =
    Array.isArray(room?.images) && room.images.length > 0
      ? room.images.map((img) => (typeof img === 'string' ? img : img?.imageUrl)).filter(Boolean)
      : [FALLBACK_IMG];

  const isRented = room?.status === 'RENTED' || room?.status === 'OCCUPIED';
  const fullAddress =
    [room?.address, room?.ward, room?.district, room?.city].filter(Boolean).join(', ') ||
    'TP. Hồ Chí Minh';

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView>
        <View style={styles.galleryWrap}>
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
            {images.map((uri, idx) => (
              <Image key={idx} source={{ uri }} style={styles.image} resizeMode="cover" />
            ))}
          </ScrollView>
          <TouchableOpacity style={styles.floatingBack} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={20} color="#1E293B" />
          </TouchableOpacity>
          {images.length > 1 && (
            <View style={styles.photoBadge}>
              <Text style={styles.photoBadgeText}>{images.length} ảnh</Text>
            </View>
          )}
        </View>

        <View style={styles.content}>
          <Text style={styles.title}>
            {room?.propertyTitle
              ? `${room.propertyTitle} - Phòng ${room?.roomNumber || ''}`
              : `Phòng ${room?.roomNumber || room?.id}`}
          </Text>
          <Text style={styles.price}>{formatVnd(room?.price)} / tháng</Text>

          <View style={styles.divider} />

          <Text style={styles.sectionHeader}>Thông tin chi tiết</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>📍 Địa chỉ:</Text>
            <Text style={styles.infoValue}>{fullAddress}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>📐 Diện tích:</Text>
            <Text style={styles.infoValue}>{room?.area || 25} m²</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>👥 Sức chứa:</Text>
            <Text style={styles.infoValue}>
              {room?.currentOccupants ?? 0}/{room?.capacity || 2} người
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>🏷️ Trạng thái:</Text>
            <Text
              style={[
                styles.infoValue,
                { color: isRented ? COLORS.danger : COLORS.success, fontWeight: '700' },
              ]}
            >
              {isRented ? 'Đã được thuê' : 'Đang trống'}
            </Text>
          </View>

          <View style={styles.divider} />

          <Text style={styles.sectionHeader}>Đánh giá từ cư dân ({reviews.length})</Text>
          {reviews.length === 0 ? (
            <Text style={styles.description}>Chưa có đánh giá nào cho phòng này.</Text>
          ) : (
            reviews.slice(0, 3).map((rv, idx) => (
              <View key={rv.id || idx} style={styles.reviewBox}>
                <View style={styles.reviewHeader}>
                  <Text style={styles.reviewAuthor}>{rv.reviewerName || 'Cư dân Roomily'}</Text>
                  <Text style={styles.reviewStars}>{'⭐'.repeat(rv.rating || 5)}</Text>
                </View>
                <Text style={styles.reviewComment}>{rv.comment}</Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <CustomButton
          title={isRented ? 'Phòng đã có người thuê' : 'Gửi Yêu Cầu Thuê Phòng'}
          onPress={handleRequestRental}
          disabled={isRented || requesting}
          loading={requesting}
        />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  galleryWrap: {
    position: 'relative',
  },
  image: {
    width,
    height: 260,
    backgroundColor: COLORS.border,
  },
  floatingBack: {
    position: 'absolute',
    top: 40,
    left: 16,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoBadge: {
    position: 'absolute',
    bottom: 28,
    right: 14,
    backgroundColor: 'rgba(15,23,42,0.7)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  photoBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  content: {
    padding: 20,
    backgroundColor: COLORS.cardBg,
    borderTopLeftRadius: SIZES.radiusLg,
    borderTopRightRadius: SIZES.radiusLg,
    marginTop: -16,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.text,
  },
  price: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.primary,
    marginTop: 6,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 16,
  },
  sectionHeader: {
    fontSize: SIZES.base,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 12,
  },
  infoLabel: {
    color: COLORS.textMuted,
    fontSize: SIZES.md,
  },
  infoValue: {
    color: COLORS.text,
    fontSize: SIZES.md,
    fontWeight: '500',
    flex: 1,
    textAlign: 'right',
  },
  description: {
    color: COLORS.textMuted,
    lineHeight: 22,
    fontSize: SIZES.md,
  },
  reviewBox: {
    backgroundColor: COLORS.background,
    borderRadius: SIZES.radiusSm,
    padding: 12,
    marginBottom: 10,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  reviewAuthor: {
    fontWeight: '700',
    color: COLORS.text,
    fontSize: 13,
  },
  reviewStars: {
    fontSize: 12,
  },
  reviewComment: {
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 19,
  },
  footer: {
    padding: 16,
    backgroundColor: COLORS.cardBg,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
});

export default RoomDetailScreen;
