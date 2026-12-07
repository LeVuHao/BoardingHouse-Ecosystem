import React from 'react';
import { View, Text, Image, StyleSheet, TouchableOpacity } from 'react-native';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';

const FALLBACK_IMG =
  'https://images.unsplash.com/photo-1522770179533-24471fcdba45?auto=format&fit=crop&w=600&q=80';

export const formatVnd = (val) => {
  if (val == null || Number.isNaN(Number(val))) return 'Thoả thuận';
  return `${Math.round(Number(val))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.')} ₫`;
};

export const RoomCard = ({ room, onPress }) => {
  const firstImg = room?.images?.[0];
  const imageUrl =
    (typeof firstImg === 'string' ? firstImg : firstImg?.imageUrl) ||
    room?.imageUrl ||
    FALLBACK_IMG;

  const title = room?.propertyTitle
    ? `${room.propertyTitle}${room?.roomNumber ? ` · P.${room.roomNumber}` : ''}`
    : room?.roomNumber
      ? `Phòng ${room.roomNumber}`
      : room?.name || room?.title || 'Phòng trọ Roomily';

  const fullAddress =
    [room?.address, room?.district, room?.city].filter(Boolean).join(', ') ||
    room?.propertyAddress ||
    'TP. Hồ Chí Minh';

  const isRented = room?.status === 'RENTED' || room?.status === 'OCCUPIED';

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => onPress && onPress(room)}
      activeOpacity={0.85}
    >
      <Image source={{ uri: imageUrl }} style={styles.image} />

      <View style={[styles.badge, isRented ? styles.badgeRented : styles.badgeAvailable]}>
        <Text style={styles.badgeText}>{isRented ? 'Đã thuê' : 'Còn trống'}</Text>
      </View>

      <View style={styles.content}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>

        <Text style={styles.address} numberOfLines={1}>
          📍 {fullAddress}
        </Text>

        <View style={styles.detailsRow}>
          <Text style={styles.detailText}>📐 {room?.area || 25} m²</Text>
          <Text style={styles.detailText}>
            👥 {room?.currentOccupants ?? 0}/{room?.capacity || room?.maxOccupants || 2} người
          </Text>
        </View>

        <View style={styles.footerRow}>
          <Text style={styles.price}>{formatVnd(room?.price)}/tháng</Text>
          <Text style={styles.viewDetailsText}>Xem chi tiết →</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    marginBottom: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.md,
  },
  image: {
    width: '100%',
    height: 180,
    backgroundColor: COLORS.border,
  },
  badge: {
    position: 'absolute',
    top: 12,
    right: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: SIZES.radiusFull,
  },
  badgeAvailable: {
    backgroundColor: COLORS.success,
  },
  badgeRented: {
    backgroundColor: COLORS.textMuted,
  },
  badgeText: {
    color: COLORS.white,
    fontSize: SIZES.xs,
    fontWeight: '700',
  },
  content: {
    padding: 16,
  },
  title: {
    fontSize: SIZES.lg,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 4,
  },
  address: {
    fontSize: SIZES.sm,
    color: COLORS.textMuted,
    marginBottom: 10,
  },
  detailsRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 12,
  },
  detailText: {
    fontSize: SIZES.sm,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  price: {
    fontSize: SIZES.lg,
    fontWeight: '800',
    color: COLORS.primary,
  },
  viewDetailsText: {
    fontSize: SIZES.sm,
    fontWeight: '700',
    color: COLORS.primary,
  },
});

export default RoomCard;
