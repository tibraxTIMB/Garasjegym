package no.garasjegym.probe;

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

/** A foreground-only probe. Optional, explicitly requested panel activation. No network or files. */
public final class MainActivity extends Activity {
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final String reply = "no.garasjegym.probe.USB." + UUID.randomUUID();
    private UsbManager usb;
    private LinearLayout choices;
    private TextView status, sample;
    private Button stop;
    private Port pending;
    private volatile Port active;
    private boolean visible;

    private static String model(UsbDevice d) {
        if (d.getVendorId() != 0x0300) return null;
        return d.getProductId() == 0x3002 ? "AKP03E rev. 2" : null;
    }

    private static boolean supported(UsbDevice d, UsbInterface i, UsbEndpoint e) {
        return model(d) != null && i.getInterfaceClass() == UsbConstants.USB_CLASS_HID
            && i.getInterfaceSubclass() == 0 && i.getInterfaceProtocol() == 0
            && i.getAlternateSetting() == 0 && e.getType() == UsbConstants.USB_ENDPOINT_XFER_INT
            && e.getDirection() == UsbConstants.USB_DIR_IN && e.getMaxPacketSize() == 512
            && i.getId() == 0 && e.getAddress() == 0x82;
    }

    private static final class Port {
        int side,angle; boolean init; final UsbDevice device;
        final UsbInterface face;
        final UsbEndpoint in;
        Port(UsbDevice d, UsbInterface i, UsbEndpoint e) { device = d; face = i; in = e; }
        String label() {
            return model(device) + " · grensesnitt " + face.getId() + " · IN " + in.getEndpointNumber();
        }
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        usb = getSystemService(UsbManager.class);
        ScrollView page = new ScrollView(this);
        LinearLayout body = column();
        page.addView(body);
        int pad = Math.round(18 * getResources().getDisplayMetrics().density);
        body.setOnApplyWindowInsetsListener((v, insets) -> {
            v.setPadding(pad + insets.getSystemWindowInsetLeft(), pad + insets.getSystemWindowInsetTop(),
                pad + insets.getSystemWindowInsetRight(), pad + insets.getSystemWindowInsetBottom());
            return insets;
        });
        body.setBackgroundColor(0xff0c1422);
        audio=getSystemService(AudioManager.class);
        label(body,"GG Leitstand   /   B04",24).setTextColor(0xffffae59);
        label(body,"Start Spotify på denne eininga først. Ha B04 i framgrunnen medan du brukar panelet.",15);
        choices=column();body.addView(choices);
        status=label(body,"Kople til AJAZZ eller prøv knappane her.",15);
        status.setTextColor(0xff80dfba);
        total=label(body,"",21);
        total.setTextColor(0xffffbd70);
        for(int r=0;r<2;r++){
            LinearLayout row=new LinearLayout(this);body.addView(row);
            for(int j=1;j<=3;j++){
                final int id=3*r+j;
                LinearLayout col=column();
                LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,-2,1);lp.setMargins(5,5,5,5);
                row.addView(col,lp);pads[id]=col;col.setBackgroundColor(0xff10171e);
                ImageView img=new ImageView(this);img.setImageBitmap(Icons.icon(id,64,0));
                col.addView(img,new LinearLayout.LayoutParams(-1,Math.round(60*getResources().getDisplayMetrics().density)));
                TextView caption=label(col,Icons.names[id-1],14);caption.setGravity(17);
                col.setOnClickListener(v->perform(id));
            }
        }
        sample=label(body,"Stort hjul for volum. Trykk inn for Snakk og tilbake.",15);
        stop=button(body,"Stopp USB",v->end("USB stoppa."));stop.setEnabled(false);
        button(body,"Søk etter USB-einingar",v->{end("Vel kontrollar.");scan();});
        label(body,"Ikon ved neste aktivering",15);
        settings=new Spinner(this);
        settings.setAdapter(new ArrayAdapter<String>(this,android.R.layout.simple_spinner_dropdown_item,
          new String[]{"60 px · 0°","60 px · 90°","60 px · 180°","60 px · 270°","64 px · 0°","64 px · 90°","64 px · 180°","64 px · 270°","Utan ikon"}));
        body.addView(settings);
        label(body,"Snakk dempar medievolumet. Trykk igjen for å gå tilbake på same lydutgang. Manuell volumendring avbryt tilbakeføring. Små hjul er ikkje tildelte.",14);
        refresh();
        setContentView(page);
    }

    private LinearLayout column() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        return box;
    }

    private TextView label(LinearLayout box, String text, int size) {
        TextView t = new TextView(this);
        t.setText(text);
        t.setTextSize(size);
        t.setTextColor(0xffe4ecf8);
        t.setPadding(0, 14, 0, 14);
        box.addView(t);
        return t;
    }

    private Button button(LinearLayout box, String text, View.OnClickListener onClick) {
        Button b = new Button(this);
        b.setText(text);
        b.setAllCaps(false);
        b.setOnClickListener(onClick);
        box.addView(b);
        return b;
    }

    private void scan() {
        choices.removeAllViews();
        if (usb == null || !getPackageManager().hasSystemFeature(PackageManager.FEATURE_USB_HOST)) {
            label(choices, "Nettbrettet melder ikkje støtte for USB-vert.", 16);
            return;
        }
        for (UsbDevice d : usb.getDeviceList().values()) {
            String id = String.format(Locale.ROOT, "%04X:%04X", d.getVendorId(), d.getProductId());
            label(choices, id + "  ·  " + (model(d) == null ? "Ukjend. Berre ID er vist." : model(d)), 17);
            if (model(d) == null) continue;
            int count = 0;
            for (int a = 0; a < d.getInterfaceCount(); ++a) {
                UsbInterface i = d.getInterface(a);
                for (int b = 0; b < i.getEndpointCount(); ++b) {
                    UsbEndpoint e = i.getEndpoint(b);
                    if (!supported(d, i, e)) continue;
                    Port p = new Port(d, i, e);
                    button(choices, "Aktiver musikkpanel", v ->
                        new android.app.AlertDialog.Builder(this)
                        .setTitle("Aktivere AJAZZ?")
                        .setMessage("B04 styrer den aktive mediespelaren og kan byte ut ikon på skjermane og setje lysstyrken til 65 %. Du kan måtte laste inn att profilen i Stream Dock. Avbryt om du vil behalde visinga. Ingen fastvare blir installert.")
                        .setPositiveButton("Aktiver", (d0,which)->select(p,true))
                        .setNegativeButton("Avbryt",null).show());
                    button(choices, "Diagnose utan styring · " + p.label(), v -> select(p,false));
                    count++;
                }
            }
            if (count == 0) label(choices, "Fann ingen støtta HID-inngang.", 16);
        }
        if (choices.getChildCount() == 0)
            label(choices, "Ingen USB-eining synleg. Sjekk datakabel, OTG og straum.", 16);
    }

    private boolean present(Port p) {
        UsbDevice d = usb.getDeviceList().get(p.device.getDeviceName());
        return d != null && d.getDeviceId() == p.device.getDeviceId()
            && d.getVendorId() == p.device.getVendorId() && d.getProductId() == p.device.getProductId();
    }

    private void select(Port p, boolean init) {
        if (pending != null || !visible) return;
        end("Vent på USB-løyve …");
        sample.setText("");
        if (!present(p)) { end("Kopla frå. Søk på nytt."); return; }
        pending = new Port(p.device, p.face, p.in); pending.init=init; int opt=settings.getSelectedItemPosition(); pending.side=opt==8?0:opt>=4?64:60; pending.angle=(opt%4)*90;
        stop.setEnabled(true);
        try {
            if (usb.hasPermission(p.device)) { openSelected(); return; }
            Intent action = new Intent(reply).setPackage(getPackageName());
            PendingIntent ask = PendingIntent.getBroadcast(this, 0, action,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_ONE_SHOT);
            usb.requestPermission(p.device, ask);
        } catch (RuntimeException ex) {
            end("Fekk ikkje be om USB-løyve.");
        }
    }

    private void openSelected() {
        Port p = pending;
        pending = null;
        if (!visible || p == null) return;
        if (!present(p) || !usb.hasPermission(p.device)) { end("Ingen tilgang. Vel inngangen på nytt."); return; }
        active = p;
        status.setText("Opnar " + p.label() + " …");
        worker.execute(() -> read(p));
    }

    private void end(String reason) {
        pending = null;
        active = null; saved=-1;refresh();
        status.setText(reason);
        stop.setEnabled(false);
    }

    private final BroadcastReceiver events = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            if (reply.equals(intent.getAction())) { openSelected(); return; }
            Port p = active != null ? active : pending;
            if (p != null && !present(p)) end("Kontrollaren vart kopla frå.");
            scan();
        }
    };

    @Override protected void onStart() {
        super.onStart();
        visible = true; audio.registerAudioDeviceCallback(routeChange,null);refresh();
        IntentFilter f = new IntentFilter(reply);
        f.addAction(UsbManager.ACTION_USB_DEVICE_ATTACHED);
        f.addAction(UsbManager.ACTION_USB_DEVICE_DETACHED);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(events, f, Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(events, f);
        scan();
    }
    @Override protected void onStop() {
        visible = false; audio.unregisterAudioDeviceCallback(routeChange); saved=-1;
        end("Lesinga er stoppa. Vel inngangen på nytt.");
        sample.setText("");
        unregisterReceiver(events);
        super.onStop();
    }
    @Override protected void onDestroy() {
        worker.shutdownNow();
        super.onDestroy();
    }

    private void tell(Port p,String message){
        runOnUiThread(()->{if(active==p)status.setText(message);});
    }
    private boolean activate(Port p, UsbDeviceConnection link){
        UsbEndpoint out=null;
        for(int j=0;j<p.face.getEndpointCount();j++){
            UsbEndpoint e=p.face.getEndpoint(j);
            if(e.getAddress()==3 && e.getType()==UsbConstants.USB_ENDPOINT_XFER_INT &&
               e.getMaxPacketSize()==1024) out=e;
        }
        if(out==null) return false;
        String[] ops={"DIS","CONNECT","LIG","CLE","LIG","STP"};
        for(int k=0;k<ops.length;k++){
            if(active!=p)return false;
            tell(p,"Sender "+(k+1)+"/6 · "+ops[k]);
            ByteBuffer buf=ByteBuffer.allocateDirect(1024);
            buf.put((byte)'C').put((byte)'R').put((byte)'T').putShort((short)0);
            buf.put(ops[k].getBytes(java.nio.charset.StandardCharsets.US_ASCII));
            if(k==3)buf.put(11,(byte)255);
            if(k==4)buf.put(10,(byte)65);
            buf.position(0);
            UsbRequest tx=new UsbRequest();
            try{
                if(!tx.initialize(link,out)||!tx.queue(buf))return false;
                try{
                    if(link.requestWait(1200)!=tx||buf.position()!=1024)return false;
                }catch(TimeoutException ex){tx.cancel();return false;}
            }finally{tx.close();}
            SystemClock.sleep(60);
        }
        if(p.side>0){
            for(int i=1;i<=6;i++){
                tell(p,"Sender ikon "+i+"/6");
                for(byte[] packet:Panel.image(i,Icons.jpeg(i,p.side,p.angle))){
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
            if(p.init&&!activate(p,link)){
                reason="Oppstart via OUT 3 feila. Kople frå og til igjen."; return;
            }
            UsbRequest req = new UsbRequest();
            try {
                if (!req.initialize(link, p.in)) { reason = "Kunne ikkje starte USB-lesing."; return; }
                tell(p,p.init?(p.side>0?"Ikon sende · prøv knappane":"Musikkstyring utan ikon"):"Diagnose · ingen mediekommandoar");
                ByteBuffer bytes=ByteBuffer.allocateDirect(512);
                InputFilter f=new InputFilter();
                UsbRequest ping=new UsbRequest();
                ByteBuffer packet=ByteBuffer.allocateDirect(1024);packet.put(Panel.cmd("CONNECT"));packet.flip();
                boolean rx=false,tx=false;
                long lastPing=SystemClock.elapsedRealtime(),lastWheel=-1000;
                try{
                    if(p.init){
                        UsbEndpoint out=null;
                        for(int i=0;i<p.face.getEndpointCount();i++)if(p.face.getEndpoint(i).getAddress()==3)out=p.face.getEndpoint(i);
                        if(out==null||!ping.initialize(link,out)){reason="Kunne ikkje halde kontakten.";return;}
                    }
                    while(active==p){
                        if(!rx){bytes.clear();if(!req.queue(bytes))break;rx=true;}
                        long clock=SystemClock.elapsedRealtime();
                        if(tx&&clock-lastPing>2000){reason="Panelet svarar ikkje. Kople til på nytt.";break;}
                        if(p.init&&!tx&&clock-lastPing>=15000){
                            packet.rewind();if(!ping.queue(packet))break;tx=true;lastPing=clock;
                        }
                        UsbRequest got;
                        try{got=link.requestWait(250);}catch(TimeoutException idle){if(!present(p))break;continue;}
                        if(got==ping){tx=false;continue;}
                        if(got!=req)break;
                        rx=false;
                        long now=SystemClock.elapsedRealtime();
                        int before=f.accepted,wheel=f.dial;
                        f.accept(bytes,bytes.position(),now);
                        int code;
                        if(f.accepted>before)code=f.latest;
                        else if(f.dial>wheel){
                            code=bytes.get(9)&255;
                            if(now-lastWheel<110)continue;
                            lastWheel=now;
                        }else continue;
                        final int key=code;
                        runOnUiThread(()->{
                            if(!visible||active!=p||SystemClock.elapsedRealtime()-now>500)return;
                            int action=Panel.action(key);
                            if(p.init&&action>0)perform(action);
                            else sample.setText(String.format(Locale.ROOT,"Kode %02X · ingen styring",key));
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
            runOnUiThread(() -> { if (active == p) end(message); });
        }
    }

    private TextView total;
    private Spinner settings;
    private final LinearLayout[] pads=new LinearLayout[7];
    private AudioManager audio;
    private int saved=-1,low=-1;
    private final AudioDeviceCallback routeChange=new AudioDeviceCallback(){
        @Override public void onAudioDevicesAdded(AudioDeviceInfo[] devs){resetRestore();}
        @Override public void onAudioDevicesRemoved(AudioDeviceInfo[] devs){resetRestore();}
    };
    private void resetRestore(){saved=-1;if(total!=null)refresh();}
    private void refresh(){
        int v=audio.getStreamVolume(STREAM_MUSIC);
        if(v!=low)saved=-1;
        total.setText((saved>=0?"Snakk   ·   ":"")+"Volum   "+v+" / "+audio.getStreamMaxVolume(STREAM_MUSIC));
    }
    @Override public boolean onKeyDown(int k, KeyEvent e){
        if(k==KeyEvent.KEYCODE_VOLUME_UP||k==KeyEvent.KEYCODE_VOLUME_DOWN){
            saved=-1;total.postDelayed(this::refresh,200);
        }
        return super.onKeyDown(k,e);
    }
    private void perform(int id){
        LinearLayout tile=pads[id];tile.setBackgroundColor(0xff156449);
        tile.postDelayed(()->tile.setBackgroundColor(0xff10171e),260);
        try{
            refresh();
            String msg=Icons.names[id-1];
            if(id<=3){
                int key=id==1?KeyEvent.KEYCODE_MEDIA_PREVIOUS:id==2?KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE:KeyEvent.KEYCODE_MEDIA_NEXT;
                long time=SystemClock.uptimeMillis();
                audio.dispatchMediaKeyEvent(new KeyEvent(time,time,KeyEvent.ACTION_DOWN,key,0));
                audio.dispatchMediaKeyEvent(new KeyEvent(time,time,KeyEvent.ACTION_UP,key,0));
                msg+=" · sendt til Android";
            }else if(audio.isVolumeFixed()){
                msg="Fast volum på denne eininga";
            }else if(id==5){
                int v=audio.getStreamVolume(STREAM_MUSIC);
                if(saved>=0&&low==v){
                    int old=saved;saved=-1;audio.setStreamVolume(STREAM_MUSIC,old,0);msg="Tilbake til førre volum";
                }else{
                    int limit=audio.getStreamMaxVolume(STREAM_MUSIC)*15/100;
                    low=Math.min(v,limit);saved=v;audio.setStreamVolume(STREAM_MUSIC,low,0);
                    msg="Snakk · trykk igjen for førre volum";
                }
            }else{
                saved=-1;
                audio.adjustStreamVolume(STREAM_MUSIC,id==4?ADJUST_LOWER:ADJUST_RAISE,0);
            }
            sample.setText(msg);refresh();total.postDelayed(this::refresh,250);
        }catch(RuntimeException e){saved=-1;sample.setText("Android avviste handlinga · "+e.getClass().getSimpleName());}
    }
}
