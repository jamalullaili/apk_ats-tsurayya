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
const theme={...DefaultTheme,colors:{...DefaultTheme.colors,background:colors.bg,card:'rgba(255,255,255,0.72)',text:colors.text,border:'rgba(255,255,255,0.8)',primary:colors.ink}};
export default function App(){
 const [ready,setReady]=useState(false);
 useEffect(()=>{initDatabase().then(()=>setReady(true)).catch(console.error);},[]);
 if(!ready)return <View style={{flex:1,justifyContent:'center',alignItems:'center',backgroundColor:colors.bg}}><ActivityIndicator size="large" color={colors.ink}/></View>;
 const tabs=[
  {name:'Dashboard',component:DashboardScreen,icon:'view-dashboard'},
  {name:'Penjualan',component:PenjualanScreen,icon:'cart-outline'},
  {name:'Nota',component:NotaScreen,icon:'file-document-edit-outline'},
  {name:'Laba',component:LabaScreen,icon:'chart-line'},
  {name:'Bon',component:BonScreen,icon:'receipt-text-outline'},
  {name:'Cetak',component:CetakScreen,icon:'printer-outline'},
 ] as const;
 return <SafeAreaProvider><StatusBar style="dark"/><NavigationContainer theme={theme}>
  <Tab.Navigator screenOptions={{
   headerShown:false,tabBarActiveTintColor:colors.ink,tabBarInactiveTintColor:'#71819A',
   tabBarStyle:{position:'absolute',left:16,right:16,bottom:10,height:66,paddingTop:7,paddingBottom:8,borderRadius:28,borderWidth:1,borderColor:'rgba(255,255,255,0.88)',backgroundColor:'rgba(255,255,255,0.76)',elevation:12,shadowColor:'#1F2937',shadowOpacity:.13,shadowRadius:20,shadowOffset:{width:0,height:8}},
   tabBarLabelStyle:{fontSize:9,fontWeight:'700'},tabBarIconStyle:{marginTop:0},
  }}>
   {tabs.map(t=><Tab.Screen key={t.name} name={t.name} component={t.component} options={{tabBarIcon:({color,size,focused})=><MaterialCommunityIcons name={t.icon as any} color={color} size={focused?size+2:size}/>}}/>)}
   <Tab.Screen name="Uang Makan" component={UangMakanScreen} options={{tabBarButton:()=>null}}/>
   <Tab.Screen name="Pengaturan" component={SettingsScreen} options={{tabBarButton:()=>null}}/>
  </Tab.Navigator>
 </NavigationContainer></SafeAreaProvider>;
}
