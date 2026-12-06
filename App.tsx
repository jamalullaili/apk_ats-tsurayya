import React,{useEffect,useState} from 'react';
import {NavigationContainer,DefaultTheme} from '@react-navigation/native';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {StatusBar} from 'expo-status-bar';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {ActivityIndicator,View} from 'react-native';
import {initDatabase} from './src/db/database';
import {DashboardScreen} from './src/screens/DashboardScreen';
import {PenjualanScreen} from './src/screens/PenjualanScreen';
import {BonScreen} from './src/screens/BonScreen';
import {NotaScreen} from './src/screens/NotaScreen';
import {LabaScreen} from './src/screens/LabaScreen';
import {CetakScreen} from './src/screens/CetakScreen';
import {SettingsScreen} from './src/screens/SettingsScreen';
import {UangMakanScreen} from './src/screens/UangMakanScreen';
import {colors} from './src/theme';
const Tab=createBottomTabNavigator();
const theme={...DefaultTheme,colors:{...DefaultTheme.colors,background:colors.bg,card:'#FFFFFF',text:colors.text,border:colors.line,primary:colors.ink}};
export default function App(){
 const [ready,setReady]=useState(false);
 useEffect(()=>{initDatabase().then(()=>setReady(true)).catch(console.error);},[]);
 if(!ready)return <View style={{flex:1,justifyContent:'center',alignItems:'center',backgroundColor:colors.bg}}><ActivityIndicator size="large" color={colors.ink}/></View>;
 const tabs=[{name:'Dashboard',component:DashboardScreen,icon:'view-dashboard-outline'},{name:'Penjualan',component:PenjualanScreen,icon:'cart-outline'},{name:'Bon',component:BonScreen,icon:'receipt-text-outline'},{name:'Nota',component:NotaScreen,icon:'file-document-outline'},{name:'Laba',component:LabaScreen,icon:'chart-line'},{name:'Uang Makan',component:UangMakanScreen,icon:'cash-multiple'},{name:'Cetak',component:CetakScreen,icon:'printer-outline'},{name:'Pengaturan',component:SettingsScreen,icon:'cog-outline'}] as const;
 return <SafeAreaProvider><StatusBar style="dark"/><NavigationContainer theme={theme}><Tab.Navigator screenOptions={{headerShown:false,tabBarActiveTintColor:colors.ink,tabBarInactiveTintColor:colors.muted,tabBarStyle:{height:66,paddingTop:7,paddingBottom:8,borderTopColor:colors.line,backgroundColor:'#FFFFFF'},tabBarLabelStyle:{fontSize:10,fontWeight:'600'}}}>{tabs.map(t=><Tab.Screen key={t.name} name={t.name} component={t.component} options={{tabBarIcon:({color,size})=><MaterialCommunityIcons name={t.icon as any} color={color} size={size}/>}}/>)}</Tab.Navigator></NavigationContainer></SafeAreaProvider>;
}
