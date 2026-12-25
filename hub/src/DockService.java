package no.garasjegym.start;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Typeface;
import android.media.*;
import android.view.KeyEvent;
import static android.media.AudioManager.*;
import android.hardware.usb.*;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.widget.*;
import java.nio.ByteBuffer;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeoutException;

import android.app.*;
import static no.garasjegym.start.MainActivity.*;
public final class DockService extends Service {
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private final android.os.Handler main=new android.os.Handler(android.os.Looper.getMainLooper());
    private UsbManager usb;
    private volatile Port active;
    static DockService live;
    static String status="Kople til AJAZZ eller prøv knappane her.",detail="Start musikk på denne eininga.";
    static volatile String stats="USB 0";
    Sound sound; Deck deck; Hue hue;
    int lastId,clockwise;
    long learnUntil,muteUntil;
    WheelSetup setup;
    int bindSlot=-1; boolean bindTurn; Runnable bound;
    void learn(){
        learnUntil=SystemClock.elapsedRealtime()+12000;
        detail="Vri berre det store hjulet eitt hakk mot høgre";
        main.postDelayed(()->{
            if(live==this&&learnUntil!=0&&SystemClock.elapsedRealtime()>=learnUntil){
                learnUntil=0;detail="Fann ingen hjulkode · prøv igjen";
            }
        },12100);
    }
    long lastTime;
    void runOnUiThread(Runnable r){main.post(r);}
    @Override public android.os.IBinder onBind(Intent i){return null;}
    @Override public void onCreate(){
        super.onCreate();usb=getSystemService(UsbManager.class);
        clockwise=getSharedPreferences("knob",0).getInt("up",0x91);
        deck=new Deck(this);hue=Hue.shared(this);sound=new Sound(getSystemService(AudioManager.class));
        Sound.duck=deck.p.getInt("duck",15);Sound.step=deck.p.getInt("step",1);Sound.direct=deck.p.getBoolean("direct",false);
        sound.audio.registerAudioDeviceCallback(sound,main);
    }
    boolean present(Port p){
        UsbDevice d=usb.getDeviceList().get(p.device.getDeviceName());
        return d!=null&&d.getDeviceId()==p.device.getDeviceId()&&model(d)!=null;
    }
    @Override public int onStartCommand(Intent i,int flags,int id){
        if(i==null||"stop".equals(i.getAction())){finishDock("USB stoppa.");return START_NOT_STICKY;}
        try{
            UsbDevice d=usb.getDeviceList().get(i.getStringExtra("device"));
            if(d==null||model(d)==null||!usb.hasPermission(d)){finishDock("Mangler USB-tilgang.");return START_NOT_STICKY;}
            NotificationManager nm=getSystemService(NotificationManager.class);
            nm.createNotificationChannel(new NotificationChannel("dock","AJAZZ",NotificationManager.IMPORTANCE_LOW));
            PendingIntent close=PendingIntent.getService(this,2,new Intent(this,DockService.class).setAction("stop"),PendingIntent.FLAG_IMMUTABLE);
            PendingIntent open=PendingIntent.getActivity(this,1,new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_IMMUTABLE);
            startForeground(49,new Notification.Builder(this,"dock").setSmallIcon(android.R.drawable.ic_media_play)
                .setContentTitle("GG Control · AJAZZ").setContentText("Musikk · Lys · WOD")
                .setOngoing(true).setContentIntent(open).addAction(android.R.drawable.ic_delete,"Stopp",close).build());
            for(int a=0;a<d.getInterfaceCount();a++){
                UsbInterface face=d.getInterface(a);
                for(int b=0;b<face.getEndpointCount();b++){
                    UsbEndpoint e=face.getEndpoint(b);
                    if(!supported(d,face,e))continue;
                    Port p=new Port(d,face,e);
                    p.init=true;p.side=i.getIntExtra("side",60);p.angle=i.getIntExtra("angle",0);
                    live=this;active=p;stats="USB 0";status="Opnar AJAZZ …";detail="Vri hjulet etter oppstart";
                    worker.execute(()->read(p));return START_NOT_STICKY;
                }
            }
            finishDock("Manglar inngang 2");
        }catch(RuntimeException ex){finishDock("Oppstart feila · "+ex.getClass().getSimpleName());}
        return START_NOT_STICKY;
    }
    void perform(int id,int key){
        lastId=id;lastTime=SystemClock.elapsedRealtime();
        try{detail=(key<0?"Skjerm":String.format(Locale.ROOT,"USB %02X",key))+" · "+sound.act(id);}
        catch(RuntimeException e){detail="Avvist · "+e.getClass().getSimpleName();}
    }
    void finishDock(String text){active=null;status=text;live=null;stopForeground(STOP_FOREGROUND_REMOVE);stopSelf();}
    @Override public void onDestroy(){
        active=null;if(live==this)live=null;
        sound.audio.unregisterAudioDeviceCallback(sound);worker.shutdownNow();super.onDestroy();
    }
    private void tell(Port p,String message){
        runOnUiThread(()->{if(active==p)status=message;});
    }
    private boolean activate(Port p, UsbDeviceConnection link){
        UsbEndpoint out=null;
        for(int j=0;j<p.face.getEndpointCount();j++){
            UsbEndpoint e=p.face.getEndpoint(j);
            if(e.getAddress()==3 && e.getType()==UsbConstants.USB_ENDPOINT_XFER_INT &&
               e.getMaxPacketSize()==1024) out=e;
        }
        if(out==null) return false;
        String[] ops=Panel.start(p.side<0);
        for(int k=0;k<ops.length;k++){
            if(active!=p)return false;
            tell(p,"Sender "+(k+1)+"/"+ops.length+" · "+ops[k]);
            ByteBuffer buf=ByteBuffer.allocateDirect(1024);
            buf.put((byte)'C').put((byte)'R').put((byte)'T').putShort((short)0);
            buf.put(ops[k].getBytes(java.nio.charset.StandardCharsets.US_ASCII));
            if(k==3)buf.put(11,(byte)255);
            if(k==4)buf.put(10,(byte)deck.p.getInt("lcd",65));
            buf.position(0);
            UsbRequest tx=new UsbRequest();
            try{
                if(!tx.initialize(link,out)||!tx.queue(buf))return false;
                try{
                    if(link.requestWait(1800)!=tx||buf.position()!=1024)return false;
                }catch(TimeoutException ex){tx.cancel();return false;}
            }finally{tx.close();}
            SystemClock.sleep(60);
        }
        if(p.side>0){
            for(int i=1;i<=6;i++){
                tell(p,"Sender ikon "+i+"/6");
                for(byte[] packet:Panel.image(i,Icons.jpeg(deck,i,p.side,p.angle))){
                    if(active!=p || !write(link,out,packet))return false;
                }
                SystemClock.sleep(25);
            }
            if(!write(link,out,Panel.cmd("STP")))return false;
        }
        return true;
    }
    private boolean write(UsbDeviceConnection link,UsbEndpoint out,byte[] packet){
        ByteBuffer b=ByteBuffer.allocateDirect(1024);b.put(packet);b.flip();
        UsbRequest tx=new UsbRequest();
        try{
            if(!tx.initialize(link,out)||!tx.queue(b))return false;
            try{return link.requestWait(1500)==tx && b.position()==1024;}
            catch(TimeoutException ex){tx.cancel();return false;}
        }finally{tx.close();}
    }
    private void read(Port p) {
        UsbDeviceConnection link = null;
        boolean claimed = false;
        String reason = "USB-tilkoplinga vart broten.";
        try {
            if (active != p || !present(p) || !supported(p.device, p.face, p.in)) return;
            link = usb.openDevice(p.device);
            if (link == null || !(claimed = link.claimInterface(p.face, true))) {
                reason = "Fekk ikkje opne inngangen. Han kan vere i bruk av Android.";
                return;
            }
            String uploaded=deck.stamp();
            if(p.init&&!activate(p,link)){
                reason="USB-utgang 3 feila. Kople frå og prøv Start med nye GG-ikon."; return;
            }
            UsbRequest req = new UsbRequest();
            try {
                if (!req.initialize(link, p.in)) { reason = "Kunne ikkje starte USB-lesing."; return; }
                tell(p,"USB open · vri stort hjul eller trykk på ein knapp");
                ByteBuffer bytes=ByteBuffer.allocateDirect(512);
                InputFilter f=new InputFilter();
                UsbRequest ping=new UsbRequest();
                ByteBuffer packet=ByteBuffer.allocateDirect(1024);packet.put(Panel.cmd("CONNECT"));packet.flip();
                boolean rx=false,tx=false;
                java.util.ArrayDeque<byte[]> packets=new java.util.ArrayDeque<>();
                String writing=uploaded;
                boolean iconTx=false;
                long lastPing=SystemClock.elapsedRealtime(),started=lastPing;
                InputFilter.Wheels wheels=new InputFilter.Wheels();
                boolean confirmed=false,warned=false;
                try{
                    if(p.init){
                        UsbEndpoint out=null;
                        for(int i=0;i<p.face.getEndpointCount();i++)if(p.face.getEndpoint(i).getAddress()==3)out=p.face.getEndpoint(i);
                        if(out==null||!ping.initialize(link,out)){reason="Kunne ikkje halde kontakten.";return;}
                    }
                    while(active==p){
                        if(!rx){bytes.clear();if(!req.queue(bytes)){reason="Kunne ikkje be om data på USB 2";break;}rx=true;}
                        long clock=SystemClock.elapsedRealtime();
                        if(!confirmed&&!warned&&clock-started>9000){
                            warned=true;tell(p,p.side<0?"Ingen trykk enno · stopp USB og prøv nye GG-ikon":"Ingen trykk enno · sjekk kabel, OTG og straum");
                        }
                        if(tx&&clock-lastPing>2000){reason="Panelet svarar ikkje. Kople til på nytt.";break;}
                        if(!tx&&p.side>0&&packets.isEmpty()&&!uploaded.equals(deck.stamp())){
                            writing=deck.stamp();
                            for(int n=1;n<=6;n++)packets.addAll(Panel.image(n,Icons.jpeg(deck,n,p.side,p.angle)));
                            packets.add(Panel.cmd("STP"));
                        }
                        if(!tx&&(!packets.isEmpty()||clock-lastPing>=15000)){
                            iconTx=!packets.isEmpty();
                            packet.clear();packet.put(iconTx?packets.removeFirst():Panel.cmd("CONNECT"));packet.flip();
                            if(!ping.queue(packet)){reason="Kunne ikkje oppdatera panelet.";break;}
                            tx=true;lastPing=clock;
                        }
                        UsbRequest got;
                        try{got=link.requestWait(250);}catch(TimeoutException idle){if(!present(p))break;continue;}
                        if(got==ping){
                            tx=false;
                            if(packet.position()!=1024){reason="Ufullstendig USB-sending.";break;}
                            if(iconTx&&packets.isEmpty())uploaded=writing;
                            continue;
                        }
                        if(got!=req)break;
                        rx=false;
                        long now=SystemClock.elapsedRealtime();
                        int before=f.accepted,wheel=f.dial;
                        f.accept(bytes,bytes.position(),now);
                        stats="USB "+f.raw+"   ·   Trykk "+f.accepted+"   ·   Hjul "+f.dial+
                            (bytes.position()>=11?String.format(Locale.ROOT,"   ·   %02X %02X",bytes.get(9)&255,bytes.get(10)&255):"");
                        int code;
                        if(f.accepted>before)code=f.latest;
                        else if(f.dial>wheel){
                            code=bytes.get(9)&255;
                        }else continue;
                        if(!confirmed){confirmed=true;tell(p,"AJAZZ · inngang stadfesta");}
                        final int rawCode=code;
                        runOnUiThread(()->{
                            if(active!=p)return; if(SystemClock.elapsedRealtime()-now>500){detail="Seint USB-svar · trykk på nytt";return;}
                            if(setup!=null){
                                WheelSetup w=setup;
                                if(w.take(rawCode)){
                                    if(w.done()){w.save(deck);muteUntil=now+600;}
                                    if(w.update!=null)w.update.run();
                                }
                                return;
                            }
                            if(bindSlot>=0){
                                if(deck.bind(bindSlot,rawCode,bindTurn)){
                                    muteUntil=now+600;bindSlot=-1;
                                    if(bound!=null)bound.run();
                                }
                                return;
                            }
                            if(Panel.dial(rawCode)){
                                if(now<learnUntil){
                                    clockwise=rawCode;deck.bind(9,rawCode,true);learnUntil=0;muteUntil=now+700;
                                    getSharedPreferences("knob",0).edit().putInt("up",clockwise).apply();
                                    detail=String.format(Locale.ROOT,"Hovudhjul lagra · %02X · vent eitt sekund og vri",clockwise);
                                    return;
                                }
                                if(now<muteUntil)return;
                            }
                            int key=deck.route(rawCode);
                            if(Panel.dial(key)&&!wheels.allow(key,now))return;
                            int action=deck.resolve(key);
                            if((action>=40&&action<=42)||action==55||action==56){
                                int profile=deck.destination(action);
                                if(front!=null)front.mode(profile);
                                else deck.choose(profile);
                                detail="Modus · "+Deck.titles[profile];
                            }else if(action>=11&&action<=13&&!deck.p.getBoolean("androidPlayer",false)){
                                if(front!=null)front.perform(action);else detail="Opne GG Control for Spotify";
                            }else if(action>=11&&action<=16)perform(action-10,rawCode);
                            else if(action>=45&&action<=49){
                                if(front!=null)front.perform(action);
                                else detail=Deck.sendBike(this,action)?"Sendt til PURE ERG":"Installer PURE ERG Control";
                            }
                            else if(hue.adjust(action))detail=hue.info;
                            else if(action==0)detail="Ingen handling";
                            else if(front!=null){if(action==37)front.press(deck.slot(key));else front.perform(action);}
                            else detail="Opne GG Heim for trening og lys";
                            lastId=key;lastTime=now;
                        });
                    }
                }finally{if(rx)req.cancel();if(tx)ping.cancel();ping.close();}
            }finally{req.close();}
        } catch (RuntimeException ex) {
            reason = "USB-lesinga stoppa (" + ex.getClass().getSimpleName() + ").";
        } finally {
            if (link != null) {
                try { if (claimed) link.releaseInterface(p.face); }
                finally { link.close(); }
            }
            String message = reason;
            runOnUiThread(() -> { if (active == p) finishDock(message); });
        }
    }

}

