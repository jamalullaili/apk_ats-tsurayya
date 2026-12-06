import React,{useCallback,useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {Alert,ScrollView,Text,View} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import {Page,Card,Action} from '../components/UI';
import {colors} from '../theme';
import {createBackupJson,getBackupCounts,inspectBackupJson,restoreBackupJson} from '../domain/backupRepository';
import {todayISO,getPendingSyncCount} from '../db/database';

export function SettingsScreen(){
 const [busy,setBusy]=useState(false);
 const [counts,setCounts]=useState(()=>getBackupCounts());
 const [pending,setPending]=useState(()=>getPendingSyncCount());
 const total=Object.values(counts).reduce((sum,n)=>sum+n,0);
 const refresh=useCallback(()=>{setCounts(getBackupCounts());setPending(getPendingSyncCount());},[]);
 useFocusEffect(useCallback(()=>{refresh();},[refresh]));
 const exportBackup=async()=>{
   if(busy)return;setBusy(true);
   try{
     const directory=FileSystem.documentDirectory;
     if(!directory)throw new Error('Folder dokumen perangkat tidak tersedia.');
     const uri=directory+`ATS-TSURAYYA-backup-${todayISO()}.json`;
     await FileSystem.writeAsStringAsync(uri,createBackupJson(),{encoding:FileSystem.EncodingType.UTF8});
     if(await Sharing.isAvailableAsync()){
       await Sharing.shareAsync(uri,{mimeType:'application/json',dialogTitle:'Simpan backup ATS-TSURAYYA'});
     }else Alert.alert('Backup dibuat',uri);
   }catch(error){Alert.alert('Backup gagal',error instanceof Error?error.message:'Tidak dapat membuat file backup.');}
   finally{setBusy(false);refresh();}
 };
 const importBackup=async()=>{
   if(busy)return;setBusy(true);
   try{
     const picked=await DocumentPicker.getDocumentAsync({type:['application/json','text/json'],copyToCacheDirectory:true,multiple:false});
     if(picked.canceled)return;
     const asset=picked.assets[0];
     const json=await FileSystem.readAsStringAsync(asset.uri,{encoding:FileSystem.EncodingType.UTF8});
     const info=inspectBackupJson(json);
     const restoredCount=Object.values(info.counts).reduce((sum,n)=>sum+n,0);
     Alert.alert(
       'Pulihkan backup?',
       `File backup tanggal ${info.createdAt?new Date(info.createdAt).toLocaleString('id-ID'):'tidak diketahui'} berisi ${restoredCount} baris data. Seluruh data lokal saat ini akan diganti oleh isi backup ini.`,
       [
         {text:'Batal',style:'cancel'},
         {text:'Pulihkan',style:'destructive',onPress:()=>{
           void (async()=>{
             setBusy(true);
             try{
               const directory=FileSystem.documentDirectory;
               if(!directory)throw new Error('Folder dokumen perangkat tidak tersedia untuk membuat cadangan pengaman.');
               const stamp=new Date().toISOString().replace(/[:.]/g,'-');
               const safetyUri=directory+`ATS-TSURAYYA-sebelum-pemulihan-${stamp}.json`;
               await FileSystem.writeAsStringAsync(safetyUri,createBackupJson(),{encoding:FileSystem.EncodingType.UTF8});
               const next=restoreBackupJson(json);
               setCounts(next);
               Alert.alert('Pemulihan selesai','Data berhasil dipulihkan. Cadangan data sebelum pemulihan juga disimpan di perangkat.');
             }catch(error){Alert.alert('Pemulihan gagal',error instanceof Error?error.message:'File backup tidak dapat dipulihkan.');}
             finally{setBusy(false);refresh();}
           })();
         }},
       ],
     );
   }catch(error){Alert.alert('Tidak dapat membaca backup',error instanceof Error?error.message:'Pilih file backup ATS-TSURAYYA berformat JSON.');}
   finally{setBusy(false);}
 };
 return <Page title="Pengaturan" subtitle="Penyimpanan lokal dan cadangan data">
  <ScrollView contentContainerStyle={{gap:12,paddingBottom:30}}>
   <Card>
    <Text style={{fontWeight:'800',fontSize:16,color:colors.text}}>Database perangkat</Text>
    <Text style={{color:colors.green,fontWeight:'700'}}>SQLite aktif · Offline-first</Text>
    <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginTop:4}}>
     <Text style={{fontSize:12,color:colors.muted}}>Perubahan menunggu sinkronisasi</Text>
     <Text style={{fontSize:14,fontWeight:'900',color:pending?colors.orange:colors.green}}>{pending.toLocaleString('id-ID')}</Text>
    </View>
    <Text style={{fontSize:12,color:colors.muted}}>Data transaksi tersimpan di perangkat dan tetap dapat digunakan tanpa internet.</Text>
    <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginTop:5}}>
     <Text style={{fontSize:12,color:colors.muted}}>Total baris data</Text>
     <Text style={{fontSize:17,fontWeight:'900',color:colors.text}}>{total.toLocaleString('id-ID')}</Text>
    </View>
    <View style={{gap:4,marginTop:3}}>
     {Object.entries(counts).map(([table,count])=><View key={table} style={{flexDirection:'row',justifyContent:'space-between'}}><Text style={{fontSize:11,color:colors.muted}}>{table}</Text><Text style={{fontSize:11,fontWeight:'700',color:colors.text}}>{count.toLocaleString('id-ID')}</Text></View>)}
    </View>
   </Card>
   <Card>
    <Text style={{fontWeight:'800',fontSize:16,color:colors.text}}>Backup dan pemulihan</Text>
    <Text style={{fontSize:12,color:colors.muted,lineHeight:18}}>Backup menyimpan seluruh tabel lokal ke satu file JSON. Simpan file di tempat aman, misalnya Google Drive atau penyimpanan HP.</Text>
    <Action title={busy?'Memproses...':'Buat Backup Data'} onPress={exportBackup}/>
    <Action title="Pulihkan dari File Backup" secondary onPress={importBackup}/>
    <Text style={{fontSize:11,color:colors.red,lineHeight:16}}>Penting: pemulihan akan mengganti seluruh data lokal saat ini. Buat backup terbaru sebelum memulihkan data.</Text>
   </Card>
   <Card>
    <Text style={{fontWeight:'800',fontSize:16,color:colors.text}}>Supabase</Text>
    <Text style={{fontSize:12,color:colors.orange,fontWeight:'700'}}>Antrean perubahan lokal aktif · Cloud belum tersambung</Text>
    <Text style={{fontSize:12,color:colors.muted,lineHeight:18}}>Setiap tambah, ubah, dan hapus pada tabel operasional dicatat otomatis ke antrean lokal. Pengiriman ke Supabase belum diaktifkan; data SQLite tetap menjadi sumber utama sampai autentikasi, RLS, dan penanganan konflik selesai diuji.</Text>
   </Card>
   <Card>
    <Text style={{fontWeight:'800',color:colors.text}}>Informasi aplikasi</Text>
    <Text style={{color:colors.muted,fontSize:12}}>ATS-TSURAYYA Native · Versi 1.0.0</Text>
    <Text style={{color:colors.muted,fontSize:12}}>React Native + Expo + SQLite</Text>
   </Card>
  </ScrollView>
 </Page>;
}
