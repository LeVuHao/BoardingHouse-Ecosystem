import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import RoomListScreen from '../screens/rooms/RoomListScreen';
import RoomDetailScreen from '../screens/rooms/RoomDetailScreen';
import MyContractsScreen from '../screens/rooms/MyContractsScreen';
import RoommateScreen from '../screens/forum/RoommateScreen';
import MyBillsScreen from '../screens/billing/MyBillsScreen';
import ProfileScreen from '../screens/profile/ProfileScreen';
import { COLORS } from '../constants/theme';

const Tab = createBottomTabNavigator();
const RoomStack = createNativeStackNavigator();

const RoomStackNavigator = () => {
  return (
    <RoomStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: COLORS.white },
        headerTintColor: COLORS.primary,
        headerTitleStyle: { fontWeight: '700' },
      }}
    >
      <RoomStack.Screen
        name="RoomList"
        component={RoomListScreen}
        options={{ title: 'Khám Phá Phòng Trọ' }}
      />
      <RoomStack.Screen
        name="RoomDetail"
        component={RoomDetailScreen}
        options={{ title: 'Chi Tiết Phòng', headerBackTitle: 'Quay lại' }}
      />
    </RoomStack.Navigator>
  );
};

export const MainTabNavigator = () => {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerStyle: { backgroundColor: COLORS.white },
        headerTintColor: COLORS.text,
        headerTitleStyle: { fontWeight: '700' },
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textLight,
        tabBarStyle: {
          backgroundColor: COLORS.white,
          borderTopColor: COLORS.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarIcon: ({ focused, color }) => {
          let iconName = 'ellipse';
          if (route.name === 'RoomsTab') {
            iconName = focused ? 'home' : 'home-outline';
          } else if (route.name === 'ContractsTab') {
            iconName = focused ? 'key' : 'key-outline';
          } else if (route.name === 'RoommateTab') {
            iconName = focused ? 'people' : 'people-outline';
          } else if (route.name === 'BillsTab') {
            iconName = focused ? 'receipt' : 'receipt-outline';
          } else if (route.name === 'ProfileTab') {
            iconName = focused ? 'person' : 'person-outline';
          }
          return <Ionicons name={iconName} size={22} color={color} />;
        },
      })}
    >
      <Tab.Screen
        name="RoomsTab"
        component={RoomStackNavigator}
        options={{
          headerShown: false,
          tabBarLabel: 'Khám phá',
        }}
      />
      <Tab.Screen
        name="ContractsTab"
        component={MyContractsScreen}
        options={{
          headerShown: false,
          tabBarLabel: 'Trọ của tôi',
        }}
      />
      <Tab.Screen
        name="RoommateTab"
        component={RoommateScreen}
        options={{
          headerShown: false,
          tabBarLabel: 'Ở ghép',
        }}
      />
      <Tab.Screen
        name="BillsTab"
        component={MyBillsScreen}
        options={{
          title: 'Hóa Đơn Của Tôi',
          tabBarLabel: 'Hóa đơn',
        }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={ProfileScreen}
        options={{
          title: 'Tài Khoản',
          tabBarLabel: 'Tài khoản',
        }}
      />
    </Tab.Navigator>
  );
};

export default MainTabNavigator;
