package no.garasjegym.start;
import android.bluetooth.*;
import android.bluetooth.le.*;
import android.os.*;
import android.widget.*;
import android.app.AlertDialog;
import java.util.*;
import static android.Manifest.permission.*;

final class Rower {
 final MainActivity a;
 final Handler ui=new Handler(Looper.getMainLooper());
 BluetoothLeScanner scanner;
 ScanCallback scan;
 BluetoothGatt link;
 AlertDialog dialog;
 LinearLayout devices;
 TextView state,meters,pace,stats,goal;
 RowData data=new RowData();
 int target,base,sub;
 long last;
 boolean rejoin;
 int attempts;
 String remembered(){return a.prefs.getString("lastMonitor","");}
 boolean matches(String address){return rejoin&&!address.isEmpty()&&address.equals(remembered());}
 void remember(String address){a.prefs.edit().putString("lastMonitor",address).apply();}
 void forget(){rejoin=false;remember("");stop("Monitor gløymd");data=new RowData();draw();}
 void resume(){
  if(dialog==null||!dialog.isShowing()||remembered().isEmpty())return;
  rejoin=true;attempts=0;
  if(allowed())authorized();else state.setText("Trykk Finn PM5 og gje Bluetooth-løyve.");
 }
 final Set<String> found=new HashSet<>();
 Rower(MainActivity a){this.a=a;}
 static UUID uuid(int id){return UUID.fromString(String.format(Locale.ROOT,"ce06%04x-43e5-11e4-916c-0800200c9a66",id));}
 static final UUID CCC=UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");
 void show(){
  if(dialog!=null&&dialog.isShowing())return;
  LinearLayout f=a.column();
  state=a.label(f,"Vel Connect på PM5. Kople frå ErgData om nødvendig.",15);state.setTextColor(a.mint);
  LinearLayout bar=a.row(f);
  a.accent(a.mini(bar,"Finn PM5",v->ask()));
  a.mini(bar,"Kople frå",v->stop("Fråkopla"));
  devices=a.column();f.addView(devices);
  LinearLayout board=a.block(f);
  a.cap(board,"DISTANSE    /    TID");
  meters=a.label(board,"—",30);meters.setTextColor(a.orange);
  a.cap(board,"TEMPO    /    TAKTFREKVENS");
  pace=a.label(board,"—",22);
  stats=a.label(board,"—",16);
  a.cap(f,"LOKALT MÅL FRÅ NO");
  LinearLayout buttons=a.row(f);
  for(int n:new int[]{500,1000,2000})a.mini(buttons,n+" m",v->{
   if(link==null||data.dm<0||SystemClock.elapsedRealtime()-last>5000){goal.setText("Vent på ferske meter frå PM5");return;}
   base=data.dm;target=n;draw();
  });
  goal=a.label(f,"Vel distanse etter tilkopling. Målet endrar ikkje PM5.",15);
  goal.setTextColor(a.mint);
  a.button(f,"Gløym lagra PM5",v->forget());
  dialog=a.sheet("ROING   /   Concept2",f);
  dialog.setOnDismissListener(d->close());
  if(remembered().isEmpty()){if(allowed())ask();}else resume();
 }
 String[] permissions(){return Build.VERSION.SDK_INT>=31?new String[]{BLUETOOTH_SCAN,BLUETOOTH_CONNECT}:new String[]{ACCESS_FINE_LOCATION};}
 boolean allowed(){for(String p:permissions())if(a.checkSelfPermission(p)!=0)return false;return true;}
 void ask(){attempts=0;rejoin=false;if(!allowed())a.requestPermissions(permissions(),515);else authorized();}
 void authorized(){
  if(dialog==null||!dialog.isShowing())return;
  if(!allowed()){state.setText("Bluetooth-søk krev løyve. På eldre Android må stadtilgang vera på.");return;}
  stop(rejoin?"Leitar etter din PM5 · vel Connect på monitoren":"Søkjer i 15 sekund …");found.clear();data=new RowData();draw();
  try{
   BluetoothManager m=a.getSystemService(BluetoothManager.class);
   BluetoothAdapter adapter=m==null?null:m.getAdapter();
   if(adapter==null||!adapter.isEnabled()){state.setText("Slå på Bluetooth og prøv igjen.");return;}
   scanner=adapter.getBluetoothLeScanner();
   scan=new ScanCallback(){
    public void onScanFailed(int code){ui.post(()->{if(scan==this)stop("Søk feila · "+code);});}
    public void onScanResult(int type,ScanResult result){ui.post(()->{
     if(scan!=this)return;
     try{
      BluetoothDevice d=result.getDevice();
      ScanRecord r=result.getScanRecord();
      String name=r==null?null:r.getDeviceName();if(name==null)name=d.getName();
      boolean service=r!=null&&r.getServiceUuids()!=null&&r.getServiceUuids().contains(new ParcelUuid(uuid(0)));
      if(!service&&(name==null||!name.toUpperCase(Locale.ROOT).startsWith("PM5")))return;
      if(!found.add(d.getAddress()))return;
      if(matches(d.getAddress())){connect(d);return;}
      state.setText("Vel monitoren på romaskina");
      a.button(devices,(name==null?"PM5":name)+"   ›",v->connect(d));
     }catch(SecurityException e){stop("Manglar Bluetooth-løyve");}
    });}
   };
   ScanCallback active=scan;scanner.startScan(active);
   ui.postDelayed(()->{if(scan!=active)return;endScan();if(found.isEmpty())state.setText("Ingen PM5. Vel Connect på monitoren og prøv igjen. På eldre Android må posisjon vera på.");},15000);
  }catch(RuntimeException e){stop("Kunne ikkje søkja. Sjekk Bluetooth og løyve.");}
 }
 void endScan(){if(scan!=null)try{scanner.stopScan(scan);}catch(RuntimeException ignored){}scan=null;}
 void close(){
  ui.removeCallbacksAndMessages(null);endScan();
  BluetoothGatt old=link;link=null;
  if(old!=null)try{old.disconnect();old.close();}catch(RuntimeException ignored){}
 }
 void stop(String msg){close();devices.removeAllViews();state.setText(msg);target=0;goal.setText("Målet er lokalt og endrar ikkje PM5.");}
 void connect(BluetoothDevice d){
  stop("Koplar til …");data=new RowData();draw();sub=0;last=0;
  try{
   link=d.connectGatt(a,false,callback,BluetoothDevice.TRANSPORT_LE);
   if(link==null){stop("Fekk ikkje kontakt");return;}
   ui.postDelayed(()->{if(last==0)stop("Ingen distansedata. Vel Connect og prøv igjen.");},18000);
  }catch(RuntimeException e){stop("Kunne ikkje kopla til");}
 }
 void on(BluetoothGatt g,Runnable r){ui.post(()->{if(link==g)try{r.run();}catch(RuntimeException e){stop("Bluetooth-feil. Prøv igjen.");}});}
 final BluetoothGattCallback callback=new BluetoothGattCallback(){
  public void onConnectionStateChange(BluetoothGatt g,int status,int s){on(g,()->{
   if(status!=0||s==BluetoothProfile.STATE_DISCONNECTED){
    boolean retry=matches(g.getDevice().getAddress())&&attempts<2;
    stop(retry?"Mista kontakt · prøver igjen …":"Fråkopla · "+status);
    if(retry){attempts++;ui.postDelayed(()->{if(a.isFinishing()||!dialog.isShowing())return;authorized();},3000L*attempts);}
   }
   else if(s==BluetoothProfile.STATE_CONNECTED&&!g.discoverServices())stop("Fann ikkje tenester");
  });}
  public void onServicesDiscovered(BluetoothGatt g,int status){on(g,()->{
   if(status!=0||g.getService(uuid(0x30))==null)stop("Manglar PM5-roteneste");else subscribe();
  });}
  public void onDescriptorWrite(BluetoothGatt g,BluetoothGattDescriptor desc,int status){on(g,()->{
   if(status!=0&&sub==0){stop("Fekk ikkje starta datalesing");return;}
   sub++;subscribe();
  });}
  public void onCharacteristicChanged(BluetoothGatt g,BluetoothGattCharacteristic c){byte[] b=c.getValue();if(b!=null)packet(g,c,b.clone());}
  public void onCharacteristicChanged(BluetoothGatt g,BluetoothGattCharacteristic c,byte[] b){packet(g,c,b);}
 };
 void subscribe(){
  while(sub<3){
   BluetoothGattCharacteristic c=link.getService(uuid(0x30)).getCharacteristic(uuid(0x31+sub));
   BluetoothGattDescriptor desc=c==null?null:c.getDescriptor(CCC);
   if(desc!=null&&link.setCharacteristicNotification(c,true)){
    desc.setValue(BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE);
    if(link.writeDescriptor(desc))return;
   }
   if(sub++==0){stop("Ingen distansekanal");return;}
  }
 }
 void packet(BluetoothGatt g,BluetoothGattCharacteristic c,byte[] b){on(g,()->{
  int id=(int)(c.getUuid().getMostSignificantBits()>>>32)&65535;
  if(!data.read(id,b))return;
  if(id==0x31){
   if(last==0){
    String address=g.getDevice().getAddress();
    if(!address.equals(remembered()))remember(address);
    rejoin=true;
   }
   if(data.dm<base)target=base=0;
   last=SystemClock.elapsedRealtime();state.setText("Tilknytt   ·   PM5");
   ui.removeCallbacks(stale);ui.postDelayed(stale,5000);
  }
  draw();
 });}
 final Runnable stale=()->state.setText("Vent på nye data · viser siste måling");
 String n(int v){return v<0?"—":Integer.toString(v);}
 void draw(){
  meters.setText((data.dm<0?"—":n(data.dm/10))+" m    "+RowData.time(data.elapsed));
  pace.setText(RowData.time(data.pace)+" /500 m    "+n(data.rate)+" tak/min");
  stats.setText(n(data.power)+" W snitt   ·   "+n(data.kcal)+" kcal   ·   "+n(data.hr)+" bpm");
  if(target>0){int remaining=target*10-(data.dm-base);goal.setText(remaining<=0?"Mål nådd   ·   "+target+" m":((remaining+9)/10)+" m att av "+target+" m");}
  else goal.setText("Vel distanse etter tilkopling. Målet endrar ikkje PM5.");
 }
}
