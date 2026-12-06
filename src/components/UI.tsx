import React from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ViewStyle, TextInputProps, Platform } from 'react-native';
import { colors } from '../theme';

export function Page({title,subtitle,children}:{title:string;subtitle?:string;children:React.ReactNode}) {
 return <View style={{flex:1,backgroundColor:colors.bg}}>
  <View style={s.pageHeader}>
   <View style={s.brandRow}><View style={s.brandMark}><Text style={s.brandMarkText}>ATS</Text></View><Text style={s.brand}>ATS-TSURAYYA</Text></View>
   <Text style={s.title}>{title}</Text>
   {!!subtitle&&<Text style={s.sub}>{subtitle}</Text>}
  </View>
  <View style={{flex:1,paddingHorizontal:15,paddingTop:8}}>{children}</View>
 </View>;
}
export function Card({children,style}:{children:React.ReactNode;style?:ViewStyle}) {
 return <View style={[s.card,style]}>{children}</View>;
}
export function Label({children}:{children:React.ReactNode}) { return <Text style={s.label}>{children}</Text>; }
export function Field(props:TextInputProps & {label:string}) {
 const {label,...rest}=props;
 return <View style={{gap:6}}>
  <Label>{label}</Label>
  <TextInput placeholderTextColor="#8291A8" {...rest} style={[s.input,props.multiline&&{height:90,textAlignVertical:'top'},props.style]}/>
 </View>;
}
export function Action({title,onPress,secondary=false}:{title:string;onPress:()=>void;secondary?:boolean}) {
 return <TouchableOpacity activeOpacity={0.82} onPress={onPress} style={[s.button,secondary&&s.secondaryButton]}>
  <Text style={[s.buttonText,secondary&&{color:colors.ink}]}>{title}</Text>
 </TouchableOpacity>;
}
export function Stat({label,value,tone='normal'}:{label:string;value:string;tone?:'normal'|'green'|'orange'}) {
 return <Card>
  <Text style={s.muted}>{label}</Text>
  <Text style={[s.stat,tone==='green'&&{color:colors.green},tone==='orange'&&{color:colors.orange}]}>{value}</Text>
 </Card>;
}
const s=StyleSheet.create({
 pageHeader:{paddingHorizontal:18,paddingTop:12,paddingBottom:13,backgroundColor:'rgba(255,255,255,0.40)',borderBottomWidth:1,borderBottomColor:'rgba(255,255,255,0.72)',...Platform.select({android:{elevation:2},ios:{shadowColor:'#1F2937',shadowOpacity:.06,shadowRadius:14,shadowOffset:{width:0,height:5}}})},
 brandRow:{flexDirection:'row',alignItems:'center',gap:8},
 brandMark:{width:25,height:25,borderRadius:14,borderWidth:1.5,borderColor:colors.blue,alignItems:'center',justifyContent:'center',backgroundColor:'rgba(255,255,255,0.62)'},
 brandMarkText:{fontSize:9,fontWeight:'900',color:colors.blue},
 brand:{fontSize:10,fontWeight:'900',letterSpacing:1.6,color:colors.muted},
 title:{fontSize:25,fontWeight:'900',color:colors.ink,marginTop:7,letterSpacing:-.5},
 sub:{fontSize:11,color:colors.muted,marginTop:2},
 card:{backgroundColor:'rgba(255,255,255,0.56)',borderRadius:22,borderWidth:1,borderColor:colors.glassBorder,padding:15,gap:9,...Platform.select({android:{elevation:3},ios:{shadowColor:'#1F2937',shadowOpacity:.10,shadowRadius:18,shadowOffset:{width:0,height:8}}})},
 label:{fontSize:12,fontWeight:'800',color:colors.muted},
 input:{borderWidth:1,borderColor:'rgba(255,255,255,0.92)',borderRadius:12,paddingHorizontal:12,paddingVertical:11,fontSize:14,color:colors.ink,backgroundColor:'rgba(255,255,255,0.68)'},
 button:{backgroundColor:colors.ink,padding:13,borderRadius:14,alignItems:'center',borderWidth:1,borderColor:'rgba(255,255,255,0.35)',...Platform.select({android:{elevation:2},ios:{shadowColor:colors.ink,shadowOpacity:.16,shadowRadius:8,shadowOffset:{width:0,height:4}}})},
 secondaryButton:{backgroundColor:'rgba(255,255,255,0.62)',borderColor:'rgba(255,255,255,0.9)'},
 buttonText:{color:'#FFFFFF',fontSize:13,fontWeight:'800'},
 muted:{fontSize:11,color:colors.muted,fontWeight:'600'},
 stat:{fontSize:20,fontWeight:'900',color:colors.ink},
});
