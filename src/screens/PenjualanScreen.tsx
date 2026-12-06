import React,{useCallback,useEffect,useMemo,useState} from 'react';
import {Alert,ScrollView,Text,TouchableOpacity,View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {db,nextGlobalTransactionId,todayISO,money} from '../db/database';
import {recalculatePerson} from '../domain/paymentRepository';
import {Page,Card,Field,Action} from '../components/UI';
import {colors} from '../theme';

type Supplier={id:number;tanggal:string;nama:string;jenis:string;ongkos:number};
type Goods={id:number;tanggal:string;pengirim:string;nama:string;dus:number;qty:number;modal:number};
type Trx={id:number;tanggal:string;pengirim:string|null;barang:string|null;pengecer:string|null;qty:number;harga:number;total:number};
type OutsideItem={nama:string;berat:string;harga:string};
const emptyOutside=():OutsideItem=>({nama:'',berat:'',harga:''});
const dateLabel=(v:string)=>{const [y,m,d]=v.split('-');return d+'/'+m+'/'+y;};

export function PenjualanScreen({route}:any){
 const [tanggal,setTanggal]=useState(todayISO());
 const [suppliers,setSuppliers]=useState<Supplier[]>([]);
 const [goods,setGoods]=useState<Goods[]>([]);
 const [transactions,setTransactions]=useState<Trx[]>([]);
 const [outside,setOutside]=useState<any[]>([]);
 const [showSupplier,setShowSupplier]=useState(false),[showGoods,setShowGoods]=useState<number|null>(null),[showSale,setShowSale]=useState<Goods|null>(null),[showOutside,setShowOutside]=useState(false);
 const [supplierName,setSupplierName]=useState(''),[supplierType,setSupplierType]=useState<'Pengirim'|'Centengan'>('Pengirim'),[fee,setFee]=useState('');
 const [goodsName,setGoodsName]=useState(''),[goodsQty,setGoodsQty]=useState(''),[goodsBoxes,setGoodsBoxes]=useState(''),[goodsCost,setGoodsCost]=useState('');
 const [buyer,setBuyer]=useState(''),[saleQty,setSaleQty]=useState(''),[salePrice,setSalePrice]=useState('');
 const [outsideName,setOutsideName]=useState(''),[outsideMode,setOutsideMode]=useState<'rincian'|'nominal'>('rincian'),[outsideNominal,setOutsideNominal]=useState(''),[outsideItems,setOutsideItems]=useState<OutsideItem[]>([emptyOutside()]);
 const [tab,setTab]=useState<'Pengirim'|'Diluar'>('Pengirim');

 useEffect(()=>{if(route?.params?.date){setTanggal(route.params.date);}},[route?.params?.date]);
 const load=()=>{
  setSuppliers(db.getAllSync<Supplier>('SELECT * FROM pengirim WHERE tanggal=? ORDER BY id',[tanggal]));
  setGoods(db.getAllSync<Goods>('SELECT * FROM barang WHERE tanggal=? ORDER BY id',[tanggal]));
  setTransactions(db.getAllSync<Trx>(`SELECT * FROM transaksi WHERE tanggal=? AND COALESCE(jenis,'') NOT LIKE 'Lapak%' ORDER BY id`,[tanggal]));
  setOutside(db.getAllSync<any>('SELECT * FROM diluar WHERE tanggal=? ORDER BY id',[tanggal]));
 };
 useFocusEffect(useCallback(()=>{load();},[tanggal]));
 const supplierGoods=(name:string)=>goods.filter(g=>g.pengirim.trim().toLowerCase()===name.trim().toLowerCase());
 const supplierTrx=(name:string,product:string)=>transactions.filter(t=>(t.pengirim||'').trim().toLowerCase()===name.trim().toLowerCase()&&(t.barang||'').trim().toLowerCase()===product.trim().toLowerCase());
 const names=useMemo(()=>[...new Set([...transactions.map(t=>t.pengecer||''),...outside.map(x=>x.nama||'')].filter(Boolean))], [transactions,outside]);
 const allocation=useMemo(()=>{const map=new Map<string,any>();names.forEach(n=>recalculatePerson(n).transactions.forEach(t=>map.set(String(t.id),t)));return map;},[names,transactions,outside]);
 const saveSupplier=()=>{
  if(!supplierName.trim()){Alert.alert('Nama belum diisi','Masukkan nama pengirim.');return;}
  db.runSync('INSERT INTO pengirim(tanggal,nama,jenis,ongkos) VALUES(?,?,?,?)',[tanggal,supplierName.trim(),supplierType,Number(fee)||0]);
  setSupplierName('');setFee('');setSupplierType('Pengirim');setShowSupplier(false);load();
 };
 const saveGoods=(supplier:Supplier)=>{
  if(!goodsName.trim()||Number(goodsQty)<=0){Alert.alert('Data belum lengkap','Nama barang dan qty wajib diisi.');return;}
  db.runSync('INSERT INTO barang(tanggal,pengirim,nama,dus,qty,modal,pieces_json) VALUES(?,?,?,?,?,?,?)',[tanggal,supplier.nama,goodsName.trim(),Number(goodsBoxes)||0,Number(goodsQty),Number(goodsCost)||0,'[]']);
  setGoodsName('');setGoodsQty('');setGoodsBoxes('');setGoodsCost('');setShowGoods(null);load();
 };
 const saveSale=()=>{
  if(!showSale||!buyer.trim()||Number(saleQty)<=0||Number(salePrice)<=0){Alert.alert('Data belum lengkap','Nama pengecer, qty dan harga wajib diisi.');return;}
  const qty=Number(saleQty),price=Number(salePrice);
  db.runSync('INSERT INTO transaksi(id,tanggal,pengirim,barang,pengecer,qty,harga,total,status) VALUES(?,?,?,?,?,?,?,?,?)',[nextGlobalTransactionId(),tanggal,showSale.pengirim,showSale.nama,buyer.trim(),qty,price,qty*price,'Belum']);
  setBuyer('');setSaleQty('');setSalePrice('');setShowSale(null);load();
 };
 const updateOutside=(i:number,k:keyof OutsideItem,v:string)=>setOutsideItems(old=>old.map((x,j)=>i===j?{...x,[k]:v}:x));
 const outsideTotal=outsideItems.reduce((s,x)=>s+(Number(x.berat)||0)*(Number(x.harga)||0),0);
 const saveOutside=()=>{
  if(!outsideName.trim()){Alert.alert('Nama belum diisi','Masukkan nama pembeli.');return;}
  const items=outsideItems.filter(x=>x.nama.trim()&&Number(x.berat)>0&&Number(x.harga)>0).map(x=>({nama:x.nama.trim(),berat:Number(x.berat),harga:Number(x.harga)}));
  const nominal=Number(outsideNominal)||0,total=outsideMode==='nominal'?nominal:items.reduce((s,x)=>s+x.berat*x.harga,0);
  if(total<=0){Alert.alert('Rincian belum lengkap','Isi nominal atau minimal satu rincian barang.');return;}
  db.runSync('INSERT INTO diluar(id,tanggal,nama,items_json,mode,nominal,total) VALUES(?,?,?,?,?,?,?)',[nextGlobalTransactionId(),tanggal,outsideName.trim(),JSON.stringify(items),outsideMode,nominal,total]);
  setOutsideName('');setOutsideNominal('');setOutsideItems([emptyOutside()]);setShowOutside(false);load();
 };
 const statusFor=(id:number)=>{const a=allocation.get('P'+id);return a?.status||'Belum';};
 return <Page title="Penjualan" subtitle="Catatan barang masuk, Pengecer, dan Diluar">
  <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{gap:12,paddingBottom:115}}>
   <Card style={{backgroundColor:'rgba(255,247,237,0.82)',borderColor:'#FED7AA'}}>
    <Text style={{fontSize:11,fontWeight:'900',letterSpacing:1,color:'#9A3412'}}>TANGGAL TRANSAKSI PENJUALAN</Text>
    <Text style={{fontSize:18,fontWeight:'900',color:colors.ink}}>{dateLabel(tanggal)}</Text>
    <Field label="Ubah tanggal (YYYY-MM-DD)" value={tanggal} onChangeText={setTanggal}/>
   </Card>
   <View style={{flexDirection:'row',gap:8}}>
    {(['Pengirim','Diluar'] as const).map(v=><TouchableOpacity key={v} onPress={()=>setTab(v)} style={{flex:1,padding:12,borderRadius:12,alignItems:'center',backgroundColor:tab===v?(v==='Diluar'?'#92400E':colors.ink):'rgba(255,255,255,0.72)',borderWidth:1,borderColor:tab===v?'transparent':colors.line}}><Text style={{fontWeight:'900',color:tab===v?'#FFFFFF':colors.ink}}>{v}</Text></TouchableOpacity>)}
   </View>
   {tab==='Pengirim'?<>
    <Card>
     <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text style={{fontSize:14,fontWeight:'900',color:colors.ink}}>Navigasi cepat</Text><TouchableOpacity onPress={()=>setShowSupplier(v=>!v)}><Text style={{fontSize:12,fontWeight:'900',color:colors.blue}}>＋ Pengirim</Text></TouchableOpacity></View>
     <View style={{flexDirection:'row',flexWrap:'wrap',gap:7}}>
      {suppliers.map(p=><TouchableOpacity key={p.id} onPress={()=>setShowGoods(p.id)} style={{paddingHorizontal:11,paddingVertical:8,borderRadius:10,backgroundColor:'#EFF6FF',borderWidth:1,borderColor:'#BFDBFE'}}><Text style={{fontSize:12,fontWeight:'800',color:colors.blue}}>{p.nama}</Text></TouchableOpacity>)}
      {suppliers.length===0&&<Text style={{fontSize:11,color:colors.muted}}>Belum ada pengirim pada tanggal ini.</Text>}
     </View>
    </Card>
    {showSupplier&&<Card>
     <Text style={{fontSize:15,fontWeight:'900',color:colors.ink}}>Tambah pengirim</Text>
     <Field label="Nama pengirim" value={supplierName} onChangeText={setSupplierName} placeholder="Nama pengirim"/>
     <View style={{flexDirection:'row',gap:8}}>{(['Pengirim','Centengan'] as const).map(v=><TouchableOpacity key={v} onPress={()=>setSupplierType(v)} style={{flex:1,padding:10,borderRadius:10,backgroundColor:supplierType===v?colors.ink:'#F1F5F9'}}><Text style={{textAlign:'center',fontWeight:'800',color:supplierType===v?'white':colors.ink}}>{v}</Text></TouchableOpacity>)}</View>
     {supplierType==='Pengirim'&&<Field label="Ongkos (Rp/kg)" value={fee} onChangeText={setFee} keyboardType="numeric"/>}
     <Action title="Simpan pengirim" onPress={saveSupplier}/>
    </Card>}
    {suppliers.map(p=>{
     const pg=supplierGoods(p.nama),totalQty=pg.reduce((s,g)=>s+g.qty,0),supplierTotal=supplierTrx(p.nama,'').reduce((s,t)=>s+t.total,0);
     return <Card key={p.id} style={{padding:0,overflow:'hidden',gap:0}}>
      <View style={{padding:14,backgroundColor:p.jenis==='Centengan'?'#B45309':colors.blue,flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
       <View style={{flex:1}}><Text style={{fontSize:16,fontWeight:'900',color:'#FFFFFF'}}>{p.nama}</Text>{p.jenis==='Centengan'?<Text style={{fontSize:10,color:'#FEF3C7',fontWeight:'900'}}>CENTENGAN</Text>:<Text style={{fontSize:10,color:'#DBEAFE'}}>Ongkos: {money(p.ongkos)} /kg</Text>}</View>
       <TouchableOpacity onPress={()=>setShowGoods(showGoods===p.id?null:p.id)} style={{paddingHorizontal:10,paddingVertical:8,borderRadius:9,backgroundColor:'rgba(255,255,255,0.18)'}}><Text style={{fontSize:11,color:'#FFFFFF',fontWeight:'900'}}>＋ Barang</Text></TouchableOpacity>
      </View>
      {showGoods===p.id&&<View style={{padding:13,gap:8,backgroundColor:'#EFF6FF'}}>
       <Text style={{fontSize:13,fontWeight:'900',color:colors.ink}}>Tambah barang masuk</Text>
       <Field label="Nama barang" value={goodsName} onChangeText={setGoodsName} placeholder="Nama barang"/>
       <View style={{flexDirection:'row',gap:8}}><View style={{flex:1}}><Field label="Dus" value={goodsBoxes} onChangeText={setGoodsBoxes} keyboardType="decimal-pad"/></View><View style={{flex:1}}><Field label="Qty (kg)" value={goodsQty} onChangeText={setGoodsQty} keyboardType="decimal-pad"/></View></View>
       <Field label="Modal/kg (Rp)" value={goodsCost} onChangeText={setGoodsCost} keyboardType="numeric"/>
       <Action title="Simpan barang" onPress={()=>saveGoods(p)}/>
      </View>}
      <View style={{padding:13,gap:9}}>
       <Text style={{fontSize:11,fontWeight:'900',color:colors.muted,letterSpacing:.8}}>BARANG MASUK · {pg.length} JENIS · {totalQty} KG</Text>
       {pg.length===0?<Text style={{fontSize:11,color:colors.muted,fontStyle:'italic'}}>Belum ada barang masuk.</Text>:pg.map(g=>{
        const sales=supplierTrx(p.nama,g.nama);
        return <View key={g.id} style={{paddingTop:9,borderTopWidth:1,borderColor:colors.line,gap:6}}>
         <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><View style={{flex:1}}><Text style={{fontSize:14,fontWeight:'900',color:colors.ink}}>{g.nama}</Text><Text style={{fontSize:11,color:colors.muted}}>{g.dus||0} dus · {g.qty} kg · Modal {money(g.modal)}/kg</Text></View><TouchableOpacity onPress={()=>{setShowSale(g);setBuyer('');setSaleQty('');setSalePrice('');}} style={{backgroundColor:colors.ink,paddingHorizontal:11,paddingVertical:8,borderRadius:9}}><Text style={{fontSize:11,fontWeight:'900',color:'#FFFFFF'}}>＋ Pengecer</Text></TouchableOpacity></View>
         {showSale?.id===g.id&&<View style={{padding:10,borderRadius:12,backgroundColor:'#F1F5F9',gap:8}}>
          <Text style={{fontSize:12,fontWeight:'900',color:colors.ink}}>Catat pengecer · {g.nama}</Text>
          <Field label="Nama pengecer" value={buyer} onChangeText={setBuyer} placeholder="Nama pengecer"/>
          <View style={{flexDirection:'row',gap:8}}><View style={{flex:1}}><Field label="Qty (kg)" value={saleQty} onChangeText={setSaleQty} keyboardType="decimal-pad"/></View><View style={{flex:1}}><Field label="Harga/kg (Rp)" value={salePrice} onChangeText={setSalePrice} keyboardType="numeric"/></View></View>
          <Text style={{fontSize:12,fontWeight:'800',color:colors.ink}}>Total: {money((Number(saleQty)||0)*(Number(salePrice)||0))}</Text>
          <Action title="Simpan pengecer" onPress={saveSale}/><Action title="Batal" secondary onPress={()=>setShowSale(null)}/>
         </View>}
         {sales.length===0?<Text style={{fontSize:11,color:colors.muted,fontStyle:'italic'}}>Belum diambil siapa-siapa.</Text>:sales.map((t,i)=>{const st=statusFor(t.id);return <View key={t.id} style={{padding:9,borderRadius:10,backgroundColor:st.startsWith('Lunas')?'#F0FDF4':st.startsWith('TU')?'#FFF7ED':'#FFFFFF',borderWidth:1,borderColor:colors.line,flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8}}>
          <View style={{flex:1}}><Text style={{fontSize:12,fontWeight:'900',color:colors.ink}}>{i+1}. {t.pengecer}</Text><Text style={{fontSize:10,color:colors.muted}}>{t.qty} kg × {money(t.harga)}</Text></View><View style={{alignItems:'flex-end'}}><Text style={{fontSize:12,fontWeight:'900',color:colors.ink}}>{money(t.total)}</Text><Text style={{fontSize:10,fontWeight:'900',color:st.startsWith('Lunas')?colors.green:st.startsWith('TU')?colors.orange:colors.red}}>{st.split(' ')[0]}</Text></View>
         </View>})}
        </View>;
       })}
      </View>
     </Card>;
    })}
   </>:<>
    <Card style={{padding:0,overflow:'hidden',gap:0}}>
     <View style={{padding:14,backgroundColor:'#92400E',flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><View><Text style={{fontSize:16,fontWeight:'900',color:'#FFFFFF'}}>Diluar</Text><Text style={{fontSize:10,color:'#FEF3C7'}}>Hutang di luar pengirim dan pengecer harian</Text></View><TouchableOpacity onPress={()=>setShowOutside(v=>!v)}><Text style={{fontSize:12,fontWeight:'900',color:'#FFFFFF'}}>＋ Tambah</Text></TouchableOpacity></View>
     {showOutside&&<View style={{padding:13,gap:8}}>
      <Field label="Nama pembeli" value={outsideName} onChangeText={setOutsideName}/>
      <View style={{flexDirection:'row',gap:8}}>{(['rincian','nominal'] as const).map(v=><TouchableOpacity key={v} onPress={()=>setOutsideMode(v)} style={{flex:1,padding:9,borderRadius:9,backgroundColor:outsideMode===v?colors.ink:'#F1F5F9'}}><Text style={{textAlign:'center',fontWeight:'800',color:outsideMode===v?'white':colors.ink}}>{v==='rincian'?'Rincian barang':'Nominal'}</Text></TouchableOpacity>)}</View>
      {outsideMode==='nominal'?<Field label="Nominal tagihan (Rp)" value={outsideNominal} onChangeText={setOutsideNominal} keyboardType="numeric"/>:outsideItems.map((x,i)=><View key={i} style={{gap:7}}><Field label="Nama barang" value={x.nama} onChangeText={v=>updateOutside(i,'nama',v)}/><View style={{flexDirection:'row',gap:8}}><View style={{flex:1}}><Field label="Berat (kg)" value={x.berat} onChangeText={v=>updateOutside(i,'berat',v)} keyboardType="decimal-pad"/></View><View style={{flex:1}}><Field label="Harga/kg" value={x.harga} onChangeText={v=>updateOutside(i,'harga',v)} keyboardType="numeric"/></View></View>{outsideItems.length>1&&<TouchableOpacity onPress={()=>setOutsideItems(old=>old.filter((_,j)=>j!==i))}><Text style={{color:colors.red,fontSize:11,fontWeight:'800'}}>Hapus barang</Text></TouchableOpacity>}</View>)}
      {outsideMode==='rincian'&&<Action title="+ Tambah barang" secondary onPress={()=>setOutsideItems(old=>[...old,emptyOutside()])}/>}
      <Text style={{fontWeight:'900',color:colors.ink}}>Total: {money(outsideMode==='nominal'?Number(outsideNominal)||0:outsideTotal)}</Text><Action title="Simpan transaksi Diluar" onPress={saveOutside}/>
     </View>}
     <View style={{padding:13,gap:8}}>
      {outside.length===0?<Text style={{fontSize:11,color:colors.muted,fontStyle:'italic'}}>Belum ada transaksi Diluar.</Text>:outside.map((x,i)=>{const a=allocation.get('D'+x.id);const st=a?.status||'Belum';let items:any[]=[];try{items=JSON.parse(x.items_json||'[]');}catch{}return <View key={x.id} style={{padding:10,borderRadius:10,backgroundColor:st.startsWith('Lunas')?'#F0FDF4':st.startsWith('TU')?'#FFF7ED':'#FFFFFF',borderWidth:1,borderColor:colors.line,flexDirection:'row',justifyContent:'space-between',gap:8}}><View style={{flex:1}}><Text style={{fontSize:12,fontWeight:'900',color:colors.ink}}>{i+1}. {x.nama}</Text><Text style={{fontSize:10,color:colors.muted}}>{x.mode==='nominal'?'Nominal langsung':items.map(z=>z.nama+' '+z.berat+' kg').join(', ')}</Text></View><View style={{alignItems:'flex-end'}}><Text style={{fontSize:12,fontWeight:'900',color:colors.ink}}>{money(x.total)}</Text><Text style={{fontSize:10,fontWeight:'900',color:st.startsWith('Lunas')?colors.green:st.startsWith('TU')?colors.orange:colors.red}}>{st.split(' ')[0]}</Text></View></View>})}
     </View>
    </Card>
   </>}
   <Text style={{fontSize:10,color:colors.muted}}>Pilih tanggal dan pengirim untuk mencatat barang masuk, lalu gunakan tombol + Pengecer pada barang terkait. Status mengikuti alokasi pembayaran gabungan Pengecer dan Diluar.</Text>
  </ScrollView>
 </Page>;
}
