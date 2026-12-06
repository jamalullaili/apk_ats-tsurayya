import React,{useCallback,useState} from 'react';
import {Alert,ScrollView,Text,TouchableOpacity,View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {db,nextGlobalTransactionId,todayISO,money} from '../db/database';
import {recalculatePerson} from '../domain/paymentRepository';
import {Page,Card,Field,Action} from '../components/UI';
import {colors} from '../theme';

type DiluarItem={nama:string;berat:string;harga:string};
const emptyItem=():DiluarItem=>({nama:'',berat:'',harga:''});

export function PenjualanScreen(){
  const [tab,setTab]=useState<'Pengecer'|'Diluar'>('Pengecer');
  const [tanggal,setTanggal]=useState(todayISO());
  const [pengirim,setPengirim]=useState('');
  const [barang,setBarang]=useState('');
  const [qty,setQty]=useState('');
  const [pengecer,setPengecer]=useState('');
  const [harga,setHarga]=useState('');
  const [rows,setRows]=useState<any[]>([]);
  const [dNama,setDNama]=useState('');
  const [dMode,setDMode]=useState<'rincian'|'nominal'>('rincian');
  const [dNominal,setDNominal]=useState('');
  const [dItems,setDItems]=useState<DiluarItem[]>([emptyItem()]);
  const [dRows,setDRows]=useState<any[]>([]);

  const load=()=>{
    const raw=db.getAllSync<any>("SELECT * FROM transaksi WHERE COALESCE(jenis,'') NOT LIKE 'Lapak%' ORDER BY tanggal DESC,id DESC LIMIT 30");
    const outside=db.getAllSync<any>('SELECT * FROM diluar ORDER BY tanggal DESC,id DESC LIMIT 30');
    const names=[...new Set([
      ...raw.map((row)=>String(row.pengecer||'').trim()),
      ...outside.map((row)=>String(row.nama||'').trim()),
    ].filter(Boolean))];
    const allocationById=new Map<string,any>();
    names.forEach((name)=>recalculatePerson(name).transactions.forEach((transaction)=>allocationById.set(String(transaction.id),transaction)));
    setRows(raw.map((row)=>({...row,allocation:allocationById.get('P'+row.id)})));
    setDRows(outside.map((row)=>({...row,allocation:allocationById.get('D'+row.id)})));
  };
  useFocusEffect(useCallback(()=>{load();},[]));

  const addPengecer=()=>{
    const q=Number(qty),h=Number(harga);
    if(!pengecer.trim()||!barang.trim()||q<=0||h<=0){
      Alert.alert('Periksa data','Nama barang, pengecer, qty dan harga wajib diisi.');return;
    }
    db.runSync('INSERT INTO transaksi(id,tanggal,pengirim,barang,pengecer,qty,harga,total,status) VALUES(?,?,?,?,?,?,?,?,?)',
      [nextGlobalTransactionId(),tanggal,pengirim.trim(),barang.trim(),pengecer.trim(),q,h,q*h,'Belum']);
    setQty('');setHarga('');Alert.alert('Tersimpan','Transaksi Pengecer disimpan di perangkat.');load();
  };

  const updateDItem=(index:number,key:keyof DiluarItem,value:string)=>{
    setDItems((old)=>old.map((item,i)=>i===index?{...item,[key]:value}:item));
  };
  const dTotal=dItems.reduce((sum,item)=>sum+(Number(item.berat)||0)*(Number(item.harga)||0),0);
  const addDiluar=()=>{
    if(!dNama.trim()){Alert.alert('Periksa data','Nama pembeli wajib diisi.');return;}
    const items=dItems.filter((item)=>item.nama.trim()&&Number(item.berat)>0&&Number(item.harga)>0)
      .map((item)=>({nama:item.nama.trim(),berat:Number(item.berat),harga:Number(item.harga)}));
    const nominal=dMode==='nominal'?Number(dNominal):0;
    if(dMode==='nominal'&&nominal<=0){Alert.alert('Periksa data','Nominal harus lebih dari nol.');return;}
    if(dMode==='rincian'&&items.length===0){Alert.alert('Periksa data','Isi minimal satu rincian barang.');return;}
    const total=dMode==='nominal'?nominal:items.reduce((sum,item)=>sum+item.berat*item.harga,0);
    db.runSync('INSERT INTO diluar(id,tanggal,nama,items_json,mode,nominal,total) VALUES(?,?,?,?,?,?,?)',
      [nextGlobalTransactionId(),tanggal,dNama.trim(),JSON.stringify(items),dMode,nominal,total]);
    setDNama('');setDNominal('');setDItems([emptyItem()]);
    Alert.alert('Tersimpan','Transaksi Diluar disimpan di perangkat.');load();
  };

  return <Page title="Penjualan" subtitle="Pencatatan transaksi Pengecer dan Diluar">
    <View style={{flexDirection:'row',gap:8,paddingHorizontal:16,paddingBottom:4}}>
      {(['Pengecer','Diluar'] as const).map((value)=><TouchableOpacity key={value} onPress={()=>setTab(value)} style={{flex:1,padding:11,borderRadius:10,alignItems:'center',backgroundColor:tab===value?colors.ink:'#FFFFFF',borderWidth:1,borderColor:tab===value?colors.ink:colors.line}}><Text style={{fontWeight:'800',color:tab===value?'#FFFFFF':colors.text}}>{value}</Text></TouchableOpacity>)}
    </View>
    <ScrollView contentContainerStyle={{gap:12,padding:16,paddingTop:8,paddingBottom:28}}>
      {tab==='Pengecer'?<>
        <Card>
          <Text style={{fontSize:16,fontWeight:'800',color:colors.text}}>Tambah transaksi Pengecer</Text>
          <Field label="Tanggal (YYYY-MM-DD)" value={tanggal} onChangeText={setTanggal}/>
          <Field label="Pengirim" value={pengirim} onChangeText={setPengirim} placeholder="Nama pengirim"/>
          <Field label="Nama barang" value={barang} onChangeText={setBarang} placeholder="Contoh: Rawit merah"/>
          <Field label="Nama pengecer" value={pengecer} onChangeText={setPengecer} placeholder="Nama pengecer"/>
          <View style={{flexDirection:'row',gap:8}}>
            <View style={{flex:1}}><Field label="Qty (kg)" keyboardType="decimal-pad" value={qty} onChangeText={setQty}/></View>
            <View style={{flex:1}}><Field label="Harga/kg (Rp)" keyboardType="numeric" value={harga} onChangeText={setHarga}/></View>
          </View>
          <Text style={{fontWeight:'700',color:colors.muted}}>Subtotal: {money((Number(qty)||0)*(Number(harga)||0))}</Text>
          <Action title="Simpan transaksi" onPress={addPengecer}/>
        </Card>
        <Text style={{fontSize:16,fontWeight:'800',color:colors.text}}>Transaksi Pengecer terakhir</Text>
        {rows.map((row)=><Card key={row.id}>
          <View style={{flexDirection:'row',justifyContent:'space-between'}}>
            <Text style={{fontWeight:'800',color:colors.text}}>{row.pengecer||'Tanpa nama'}</Text>
            <Text style={{fontSize:11,color:colors.muted}}>{row.tanggal}</Text>
          </View>
          <Text style={{color:colors.muted}}>{row.barang} · {row.qty} kg × {money(row.harga)}</Text>
          <Text style={{fontWeight:'800',color:colors.text}}>{money(row.total)}</Text>
          <Text style={{fontSize:11,fontWeight:'800',color:row.allocation?.status?.startsWith('Lunas')?colors.green:row.allocation?.status?.startsWith('TU')?colors.orange:colors.red}}>{row.allocation?.status||'Belum'}</Text>
          {row.allocation?.status?.startsWith('TU')&&<Text style={{fontSize:11,color:colors.muted}}>TU · saldo teralokasi {money(row.allocation.alloc)}</Text>}
        </Card>)}
      </>:<>
        <Card>
          <Text style={{fontSize:16,fontWeight:'800',color:colors.text}}>Tambah transaksi Diluar</Text>
          <Field label="Tanggal (YYYY-MM-DD)" value={tanggal} onChangeText={setTanggal}/>
          <Field label="Nama pembeli" value={dNama} onChangeText={setDNama} placeholder="Nama pembeli"/>
          <Text style={{fontSize:12,fontWeight:'700',color:colors.muted}}>Jenis pencatatan</Text>
          <View style={{flexDirection:'row',gap:8}}>
            {(['rincian','nominal'] as const).map((value)=><TouchableOpacity key={value} onPress={()=>setDMode(value)} style={{flex:1,padding:10,borderRadius:9,alignItems:'center',backgroundColor:dMode===value?colors.ink:'#F5F5F4',borderWidth:1,borderColor:dMode===value?colors.ink:colors.line}}><Text style={{fontWeight:'700',color:dMode===value?'#FFFFFF':colors.text}}>{value==='rincian'?'Rincian barang':'Nominal langsung'}</Text></TouchableOpacity>)}
          </View>
          {dMode==='nominal'?<Field label="Nominal tagihan (Rp)" value={dNominal} onChangeText={setDNominal} keyboardType="numeric"/>:<>
            {dItems.map((item,index)=><View key={index} style={{gap:8,paddingTop:8,borderTopWidth:index?1:0,borderTopColor:colors.line}}>
              <Text style={{fontSize:12,fontWeight:'800',color:colors.text}}>Barang {index+1}</Text>
              <Field label="Nama barang" value={item.nama} onChangeText={(value)=>updateDItem(index,'nama',value)} placeholder="Nama barang"/>
              <View style={{flexDirection:'row',gap:8}}>
                <View style={{flex:1}}><Field label="Berat (kg)" value={item.berat} onChangeText={(value)=>updateDItem(index,'berat',value)} keyboardType="decimal-pad"/></View>
                <View style={{flex:1}}><Field label="Harga/kg (Rp)" value={item.harga} onChangeText={(value)=>updateDItem(index,'harga',value)} keyboardType="numeric"/></View>
              </View>
              {dItems.length>1&&<TouchableOpacity onPress={()=>setDItems((old)=>old.filter((_,i)=>i!==index))}><Text style={{fontSize:11,color:colors.red,fontWeight:'700'}}>Hapus barang</Text></TouchableOpacity>}
            </View>)}
            <Action title="+ Tambah barang" secondary onPress={()=>setDItems((old)=>[...old,emptyItem()])}/>
          </>}
          <Text style={{fontWeight:'800',color:colors.muted}}>Total: {money(dMode==='nominal'?(Number(dNominal)||0):dTotal)}</Text>
          <Action title="Simpan transaksi Diluar" onPress={addDiluar}/>
        </Card>
        <Text style={{fontSize:16,fontWeight:'800',color:colors.text}}>Transaksi Diluar terakhir</Text>
        {dRows.map((row)=>{
          let items:any[]=[];try{items=JSON.parse(row.items_json||'[]');}catch{}
          return <Card key={row.id}>
            <View style={{flexDirection:'row',justifyContent:'space-between'}}>
              <Text style={{fontWeight:'800',color:colors.text}}>{row.nama}</Text>
              <Text style={{fontSize:11,color:colors.muted}}>{row.tanggal}</Text>
            </View>
            <Text style={{fontSize:12,color:colors.muted}}>{row.mode==='nominal'?'Nominal langsung':items.map((item)=>item.nama+' '+item.berat+' kg').join(', ')}</Text>
            <Text style={{fontWeight:'800',color:colors.text}}>{money(row.mode==='nominal'?row.nominal:row.total)}</Text>
            <Text style={{fontSize:11,fontWeight:'800',color:row.allocation?.status?.startsWith('Lunas')?colors.green:row.allocation?.status?.startsWith('TU')?colors.orange:colors.red}}>{row.allocation?.status||'Belum'}</Text>
          </Card>;
        })}
      </>}
    </ScrollView>
  </Page>;
}
