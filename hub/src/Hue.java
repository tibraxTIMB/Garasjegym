package no.garasjegym.start;
import android.content.*;
import android.os.*;
import android.security.keystore.*;
import android.util.Base64;
import java.net.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import java.security.*;
import java.security.cert.*;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import javax.net.ssl.*;
import org.json.*;

final class Hue {
 private static Hue instance;
 static synchronized Hue shared(Context c){if(instance==null)instance=new Hue(c.getApplicationContext());return instance;}
 boolean adjust(int a){
  if(a>=17&&a<=21)manual(a-17);
  else if(a==22)mode(!auto);
  else if(a==23||a==24)dim(a==23?-5:5);
  else if(a==25)manual(scene+1);
  else if(a==29)off();
  else return false;
  return true;
 }
 static final String[] labels={"Grunnlys","Gjer klar","Arbeid","Kvile","Ferdig"};
 static final double[][] xy={{.323,.329},{.55,.41},{.19,.68},{.16,.15},{.47,.47},{.67,.31},{.33,.16},{.16,.34},{.41,.39}};
 final Context ctx;
 final SharedPreferences prefs;
 final Handler ui=new Handler(Looper.getMainLooper());
 final ExecutorService io=Executors.newSingleThreadExecutor();

 volatile String info="Hue er ikkje para";
 String phase="idle";
 boolean auto;
 int brightness,scene=0;
 volatile int rev;
 volatile String lamp;
 private String ip,identity,token;
 private SSLSocketFactory ssl;
 private volatile boolean closed;
 Hue(Context c){
  ctx=c.getApplicationContext();prefs=ctx.getSharedPreferences("bridge07",0);
  lamp=prefs.getString("lamp","");brightness=prefs.getInt("brightness",65);
  auto=Deck.autoNow=prefs.getBoolean("auto",false)&&!lamp.isEmpty();
  if(!lamp.isEmpty())info=prefs.getString("name","Hue")+" · lagra";
 }
 String address(){return prefs.getString("ip","");}
 static boolean local(String s){
  String[] a=s.split("\\.",-1);if(a.length!=4)return false;
  for(String k:a)if(!k.matches("0|[1-9][0-9]{0,2}")||Integer.parseInt(k)>255)return false;
  int n=Integer.parseInt(a[1]);
  return a[0].equals("10")||a[0].equals("192")&&n==168||a[0].equals("172")&&n>=16&&n<=31;
 }
 String secret(String value,boolean encrypt)throws Exception{
  KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);
  String alias="gg.hue07";
  if(!ks.containsAlias(alias)){
   KeyGenerator gen=KeyGenerator.getInstance("AES","AndroidKeyStore");
   gen.init(new KeyGenParameterSpec.Builder(alias,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
     .setBlockModes("GCM").setEncryptionPaddings("NoPadding").build());gen.generateKey();
  }
  Key k=ks.getKey(alias,null);
  Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
  if(encrypt){
   c.init(Cipher.ENCRYPT_MODE,k);
   return Base64.encodeToString(c.getIV(),2)+"."+Base64.encodeToString(c.doFinal(value.getBytes("UTF-8")),2);
  }
  String[] parts=value.split("\\.");
  c.init(Cipher.DECRYPT_MODE,k,new GCMParameterSpec(128,Base64.decode(parts[0],2)));
  return new String(c.doFinal(Base64.decode(parts[1],2)),"UTF-8");
 }
 void prepare()throws Exception{
  if(ssl!=null)return;
  // Signify Hue and Philips Hue roots from github.com/openhue/openhue-go/blob/main/certs.go
  KeyStore trust=KeyStore.getInstance(KeyStore.getDefaultType());trust.load(null,null);
  try(InputStream in=ctx.getAssets().open("hue.pem")){
   int i=0;
   for(java.security.cert.Certificate cert:CertificateFactory.getInstance("X.509").generateCertificates(in))
    trust.setCertificateEntry("hue"+i++,cert);
  }
  TrustManagerFactory factory=TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());
  factory.init(trust);SSLContext c=SSLContext.getInstance("TLS");c.init(null,factory.getTrustManagers(),null);ssl=c.getSocketFactory();
 }
 static String cn(SSLSession s){
  try{
   X509Certificate leaf=(X509Certificate)s.getPeerCertificates()[0];
   java.util.regex.Matcher m=java.util.regex.Pattern.compile("(?:^|,)CN=([0-9a-fA-F]{16})(?:,|$)").matcher(leaf.getSubjectX500Principal().getName());
   if(m.find())return m.group(1).toLowerCase(Locale.ROOT);
  }catch(Exception ignored){}
  return "";
 }
 String call(String method,String path,String body)throws Exception{
  prepare();
  if(!local(ip))throw new IOException();
  HttpsURLConnection c=(HttpsURLConnection)new URL("https://"+ip+path).openConnection(Proxy.NO_PROXY);
  c.setSSLSocketFactory(ssl);
  c.setHostnameVerifier((host,s)->{
   String id=cn(s);if(id.isEmpty()||(!identity.isEmpty()&&!identity.equals(id)))return false;
   identity=id;return true;
  });
  c.setInstanceFollowRedirects(false);c.setConnectTimeout(2500);c.setReadTimeout(3000);
  c.setRequestMethod(method);c.setRequestProperty("Connection","close");c.setUseCaches(false);
  if(!path.equals("/api"))c.setRequestProperty("hue-application-key",token);
  try{
   if(body!=null){
    c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json");
    try(OutputStream out=c.getOutputStream()){out.write(body.getBytes("UTF-8"));}
   }
   int status=c.getResponseCode();
   if(status<200||status>=300)throw new IOException("HTTP "+status);
   try(BufferedReader br=new BufferedReader(new InputStreamReader(c.getInputStream(),"UTF-8"))){
    StringBuilder buf=new StringBuilder();String line;
    while((line=br.readLine())!=null){buf.append(line);if(buf.length()>2000000)throw new IOException();}
    return buf.toString();
   }
  }finally{c.disconnect();}
 }
 void restore()throws Exception{
  if(token!=null)return;
  ip=address();identity=prefs.getString("bridge","");
  if(identity.isEmpty())throw new IOException();
  token=secret(prefs.getString("key",""),false);
 }
 void fail(Exception e){
  info=e instanceof HueRoom.Problem?e.getMessage():e instanceof SSLException?"Hue · sjekk sertifikat og Bridge-versjon":
   e instanceof java.net.SocketTimeoutException?"Hue · sjekk IP og Wi-Fi":"Hue · ingen kontakt. Sjekk IP, Wi-Fi og paring.";
 }
 private JSONArray resources(String type)throws Exception{
  JSONObject res=new JSONObject(call("GET","/clip/v2/resource/"+type,null));
  if(res.getJSONArray("errors").length()!=0)throw new HueRoom.Problem("Hue avviste oppslaget. Sjekk paringa.");
  return res.getJSONArray("data");
 }
 private HueRoom findRoom()throws Exception{
  return HueRoom.inspect(resources("room"),resources("device"));
 }
 private volatile long lastCheck=-60000;
 void list(String host,boolean pair){
  if(!local(host)){info="Skriv lokal IPv4-adresse utan https";return;}
  if(!pair&&!host.equals(address())){info="Par denne adressa først";return;}
  final int request=++rev;info=pair?"Parar …":"Hentar rommet Garasje …";
  io.execute(()->{
   try{
    token=null;lastCheck=-60000;
    if(pair){
     ip=host;identity="";
     JSONObject r=new JSONArray(call("POST","/api","{\"devicetype\":\"ggleitstand#android\"}")).getJSONObject(0);
     if(!r.has("success")){
      int err=r.has("error")?r.getJSONObject("error").optInt("type",-1):-1;
      info=err==101?"Trykk på den runde Bridge-knappen og vel Par på nytt.":"Brua avviste paring · feil "+err;
      return;
     }
     String key=r.getJSONObject("success").getString("username");
     if(identity.isEmpty())throw new SSLException("ID");
     String cipher=secret(key,true);if(request!=rev){token=null;return;}
     if(!identity.equals(prefs.getString("bridge","")))prefs.edit().remove("motionId").remove("motionName").remove("motionActive").apply();
     prefs.edit().remove("lamp").remove("name").remove("auto").putString("key",cipher).putString("ip",ip).putString("bridge",identity).apply();
     token=key;lamp="";ui.post(()->{auto=Deck.autoNow=false;});
    }else restore();
    if(request==rev)info="Para · sjekkar rommet Garasje …";
    HueRoom target=findRoom();
    ui.post(()->{
     if(closed||request!=rev)return;

     lamp=target.id;
     lastCheck=SystemClock.elapsedRealtime();
     info=target.label()+" · klar";
     prefs.edit().putString("lamp",target.id).putString("name",target.label()).apply();
    });
   }catch(Exception e){token=null;if(request==rev)fail(e);}
  });
 }
 HueMotion movement=new HueMotion();
 volatile String motionInfo="";
 boolean foreground,reading,discovering;
 int motionEpoch;
 long nextRead;
 String sensor(){return prefs.getString("motionId","");}
 String sensorName(){return prefs.getString("motionName","Ingen sensor vald");}
 boolean followsMotion(){return prefs.getBoolean("motionActive",false)&&HueMotion.valid(sensor());}
 void foreground(boolean on){
  foreground=on;motionEpoch++;nextRead=0;
  if(!on)motionInfo="";
 }
 void selectMotion(String id,String name){
  motionEpoch++;nextRead=0;motionInfo="";
  prefs.edit().putString("motionId",id).putString("motionName",name).putBoolean("motionActive",false).apply();
  movement=new HueMotion();
 }
 void enableMotion(boolean on){
  prefs.edit().putBoolean("motionActive",on).apply();
  motionEpoch++;nextRead=0;motionInfo="";
  if(on)movement=new HueMotion();
 }
 interface Found {void show(List<HueMotion.Sensor> choices,String message);}
 void discover(Found callback){
  if(discovering)return;
  if(lamp.isEmpty()){callback.show(Collections.emptyList(),"Par brua og finn Garasje først.");return;}
  discovering=true;
  final String bridge=address();
  io.execute(()->{
   List<HueMotion.Sensor> found=new ArrayList<>();
   String error="";
   try{restore();found=HueMotion.sensors(resources("motion"),resources("device"));}
   catch(Exception e){error="Fekk ikkje lese sensorane. Sjekk Hue Bridge og Wi-Fi.";}
   List<HueMotion.Sensor> sensors=found;String message=error;
   ui.post(()->{
    discovering=false;
    if(foreground&&!closed&&bridge.equals(address()))callback.show(sensors,message);
   });
  });
 }
 void pollMotion(long now,boolean preview){
  if(reading||discovering||!foreground||closed||lamp.isEmpty()||now<nextRead)return;
  String sid=sensor(),gid=lamp;
  if(!HueMotion.valid(sid)||(!followsMotion()&&!preview))return;
  int epoch=motionEpoch,revision=rev;
  boolean guard=followsMotion()&&HueMotion.guard(auto,phase);
  reading=true;nextRead=now+3000;
  io.execute(()->{
   Boolean value=null;
   boolean off=false,failed=false;
   try{
    restore();
    if(guard)off=HueMotion.isOff(HueMotion.resource(resources("grouped_light/"+gid),"grouped_light",gid));
    JSONObject sample=HueMotion.resource(resources("motion/"+sid),"motion",sid);
    value=HueMotion.motion(sample,System.currentTimeMillis());
    if(!guard&&Boolean.TRUE.equals(value))off=HueMotion.isOff(HueMotion.resource(resources("grouped_light/"+gid),"grouped_light",gid));
   }catch(Exception e){failed=true;}
   Boolean detected=value;boolean dark=off,lost=failed;
   ui.post(()->{
    reading=false;
    if(closed||!foreground||epoch!=motionEpoch||!gid.equals(lamp)||!sid.equals(sensor()))return;
    if(lost)nextRead=SystemClock.elapsedRealtime()+9000;
    motionInfo=lost?"Sjekk sensor og Wi-Fi":detected==null?"Ugyldig eller inaktiv sensor":detected?"Rørsle no":"Ingen rørsle";
    if(!followsMotion()||revision!=rev)return;
    boolean arrived=movement.arrival(detected);
    if(!dark)return;
    if(guard&&HueMotion.guard(auto,phase)){send();return;}
    if(!lost&&arrived&&!guard&&"idle".equals(phase)&&!Deck.timerOpen){scene=0;preset();}
   });
  });
 }
 void mode(boolean on){
  if(!on)readyUntil=0;
  if(lamp.isEmpty()){info="Finn rommet Garasje først";return;}
  auto=Deck.autoNow=on;prefs.edit().putBoolean("auto",on).apply();
  if(on)follow();else{rev++;info="Manuell styring";}
 }
 long idleSince=-1,doneSince=-1,readyUntil;
 void prepareGym(long now){
  if(lamp.isEmpty()){info="Finn rommet Garasje først";return;}
  readyUntil=now+300000;idleSince=doneSince=-1;phase="prepare";mode(true);
 }
 void observe(String next,long now){
  if(next.equals("idle")&&now<readyUntil)return;
  readyUntil=0;
  if(next.equals("done")){
   if(doneSince<0)doneSince=now;
   phase(now-doneSince<12000?"done":"idle");idleSince=-1;return;
  }
  if(next.equals("idle")){
   if(idleSince<0)idleSince=now;
   if(now-idleSince<3000||(doneSince>=0&&now-doneSince<12000))return;
  }
  idleSince=-1;doneSince=-1;
  if(next.equals("soon"))next=prefs.getBoolean("cue5",true)?"prepare":"rest";
  if(next.equals("paused"))next="rest";
  if(next.equals("ready"))next="prepare";
  phase(next);
 }
 void phase(String next){if(next.equals(phase))return;phase=next;if(auto)follow();}
 static final String[] tones={"Kvit","Oransje","Grøn","Blå","Gull","Raud","Fiolett","Turkis","Varmkvit"};
 int tone(int i){return prefs.getInt("tone"+i,i);}
 int level(int i){return prefs.getInt("level"+i,65);}
 void preset(){brightness=Math.max(5,Math.min(100,level(scene)+prefs.getInt("trim",0)));send();}
 void follow(){scene=phase.equals("work")?2:phase.equals("rest")?3:phase.equals("prepare")?1:phase.equals("done")?4:0;preset();}
 void manual(int n){mode(false);scene=(n+5)%5;preset();}
 void dim(int n){
  if(lamp.isEmpty()){info="Finn rommet Garasje først";return;}
  brightness=Math.max(5,Math.min(100,brightness+n));
  prefs.edit().putInt("brightness",brightness).putInt("trim",brightness-level(scene)).apply();
  send(true,true);
 }
 void off(){movement.manualOff();mode(false);send(false);}
 void send(){send(true);}
 void send(boolean on){send(on,false);}
 volatile int pendingScene=-1;
 void send(boolean on,boolean dimOnly){
  if(lamp.isEmpty()){info="Finn rommet Garasje først";return;}
  if(!dimOnly)pendingScene=on?scene:-1;
  final int r=++rev,b=brightness,s=scene,t=tone(scene);final String id=lamp;
  info=on?"Sender "+labels[s]+" …":"Slår av …";
  ui.postDelayed(()->{
   if(r!=rev||closed)return;
   io.execute(()->{
    if(r!=rev)return;
    try{
     restore();
     if(SystemClock.elapsedRealtime()-lastCheck>=30000){
      HueRoom room=findRoom();
      if(r!=rev||closed)return;
      if(!id.equals(room.id)){
       if(r==rev)info="Rommet er endra. Trykk Oppdater lys.";
       return;
      }
      if(!room.label().equals(prefs.getString("name","")))prefs.edit().putString("name",room.label()).apply();
      lastCheck=SystemClock.elapsedRealtime();
     }
     if(r!=rev||closed)return;
     String data=String.format(Locale.US,"{\"on\":{\"on\":true},\"dimming\":{\"brightness\":%d},\"color\":{\"xy\":{\"x\":%.3f,\"y\":%.3f}}}",b,xy[t][0],xy[t][1]);
     if(dimOnly&&pendingScene!=s)data="{\"dimming\":{\"brightness\":"+b+"}}";
     if(!on)data="{\"on\":{\"on\":false}}";
     JSONObject res=new JSONObject(call("PUT","/clip/v2/resource/grouped_light/"+id,data));
     if(res.getJSONArray("errors").length()==0&&res.getJSONArray("data").length()>0)if(r==rev)pendingScene=-1;
     if(r==rev)info=res.getJSONArray("errors").length()==0&&res.getJSONArray("data").length()>0?prefs.getString("name","Garasje")+(on?" · "+labels[s]+" · "+b+" %":" · av"):"Hue avviste fargen";
    }catch(Exception e){if(r==rev)fail(e);}
   });
  },90);
 }
 void forget(){selectMotion("","Ingen sensor vald");rev++;auto=Deck.autoNow=false;lamp="";io.execute(()->{prefs.edit().remove("lamp").remove("name").remove("auto").remove("key").remove("ip").remove("bridge").apply();token=null;info="Lokal kopling sletta";});}
 void close(){closed=true;rev++;io.shutdownNow();}
}

