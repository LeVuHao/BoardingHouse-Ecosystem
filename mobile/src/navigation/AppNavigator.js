import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import AuthNavigator from './AuthNavigator';
import MainTabNavigator from './MainTabNavigator';
import RoomDetailScreen from '../screens/rooms/RoomDetailScreen';
import MyContractsScreen from '../screens/rooms/MyContractsScreen';
import MyBillsScreen from '../screens/billing/MyBillsScreen';
import CreatePostScreen from '../screens/forum/CreatePostScreen';
import ChatScreen from '../screens/forum/ChatScreen';
import NotificationsScreen from '../screens/profile/NotificationsScreen';
import MaintenanceTicketsScreen from '../screens/profile/MaintenanceTicketsScreen';
import { COLORS } from '../constants/theme';

const RootStack = createNativeStackNavigator();

export const AppNavigator = () => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      {isAuthenticated ? (
        <RootStack.Navigator screenOptions={{ headerShown: false }}>
          <RootStack.Screen name="MainTabs" component={MainTabNavigator} />
          <RootStack.Screen name="RoomDetail" component={RoomDetailScreen} />
          <RootStack.Screen name="MyContracts" component={MyContractsScreen} />
          <RootStack.Screen
            name="MyBills"
            component={MyBillsScreen}
            options={{ headerShown: true, title: 'Hóa Đơn Thanh Toán', headerBackTitle: 'Quay lại' }}
          />
          <RootStack.Screen
            name="CreatePost"
            component={CreatePostScreen}
            options={{ presentation: 'modal' }}
          />
          <RootStack.Screen name="Chat" component={ChatScreen} />
          <RootStack.Screen name="Notifications" component={NotificationsScreen} />
          <RootStack.Screen name="MaintenanceTickets" component={MaintenanceTicketsScreen} />
        </RootStack.Navigator>
      ) : (
        <AuthNavigator />
      )}
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
});

export default AppNavigator;
