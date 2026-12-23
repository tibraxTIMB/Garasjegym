package no.garasjegym.probe;

import android.app.Activity;
import android.bluetooth.*;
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
import android.view.ViewGroup;
import android.webkit.*;
import android.widget.*;
import java.nio.ByteBuffer;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeoutException;


public final class MainActivity extends Activity {
    
    private final String reply = "no.garasjegym.probe.USB." + UUID.randomUUID();
    private UsbManager usb;
    private LinearLayout choices;
    private TextView status, sample;
    private Button stop;
    private Port pending;
    
    private boolean visible;

    static String model(UsbDevice d) {
        if (d.getVendorId() != 0x0300) return null;
        return d.getProductId() == 0x3002 ? "AKP03E rev. 2" : null;
    }

    static boolean supported(UsbDevice d, UsbInterface i, UsbEndpoint e) {
        return model(d) != null && i.getInterfaceClass() == UsbConstants.USB_CLASS_HID
            && i.getInterfaceSubclass() == 0 && i.getInterfaceProtocol() == 0
            && i.getAlternateSetting() == 0 && e.getType() == UsbConstants.USB_ENDPOINT_XFER_INT
            && e.getDirection() == UsbConstants.USB_DIR_IN && e.getMaxPacketSize() == 512
            && i.getId() == 0 && e.getAddress() == 0x82;
    }

    static final class Port {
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
        audio=getSystemService(AudioManager.class);local=new Sound(audio);setVolumeControlStream(STREAM_MUSIC);
        label(body,"GG Leitstand   /   B08",24).setTextColor(0xffffae59);
        hue=new Hue(this);
        button(body,"Fjernstyring · telefon og nettbrett",v->chooseRole());
        linkInfo=label(body,"Éi eining",15);linkInfo.setTextColor(0xff80dfba);
        button(body,"Opne GarasjeGym",v->{
            if(link!=null&&!link.tablet){hint("Opne GG på nettbrettet");return;}
            openGG();
        });
        button(body,"Hue · oppsett og lystest",v->hueDialog());
        hueInfo=label(body,"",14);
        label(body,"Hald B08 open på begge skjermane. Bruk GG-klokka i B08 på nettbrettet.",14);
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
        sample=label(body,"",15);
        stop=button(body,"Stopp USB",v->end("USB stoppa."));stop.setEnabled(false);
        diagnostics=label(body,"USB 0",15);
        button(body,"Søk etter USB-einingar",v->scan());
        label(body,"Ikon ved neste aktivering",15);
        settings=new Spinner(this);
        settings.setAdapter(new ArrayAdapter<String>(this,android.R.layout.simple_spinner_dropdown_item,
          new String[]{"60 px · 0°","60 px · 90°","60 px · 180°","60 px · 270°","64 px · 0°","64 px · 90°","64 px · 180°","64 px · 270°","Utan ikon"}));
        body.addView(settings);
        label(body,"Snakk dempar medievolumet. Trykk igjen for å gå tilbake på same lydutgang. Manuell volumendring avbryt tilbakeføring. Stort hjul styrer volum. Små hjul styrer lysstyrke og farge. Dei tre runde knappane styrer musikken.",14);
        refresh();
        stack=new ViewFlipper(this);stack.addView(page);setContentView(stack);
        try(java.io.InputStream in=getAssets().open("gg.js");java.util.Scanner sc=new java.util.Scanner(in,"UTF-8")){
            sc.useDelimiter("\\A");script=sc.next();
        }catch(Exception e){status.setText("Kan ikkje laste GG-styring");}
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
                    button(choices, "Aktiver GG-panel", v ->
                        new android.app.AlertDialog.Builder(this)
                        .setTitle("Aktivere AJAZZ?")
                        .setMessage("B08 held kontakten i bakgrunnen, styrer den aktive mediespelaren og kan byte ut ikon på skjermane og setje lysstyrken til 65 %. Du kan måtte laste inn att profilen i Stream Dock. Avbryt om du vil behalde visinga. Ingen fastvare blir installert.")
                        .setPositiveButton("Aktiver", (d0,which)->select(p,true))
                        .setNegativeButton("Avbryt",null).show());
                    button(choices, "Styr utan å sende ikon på nytt", v -> select(p,false));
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
        if(DockService.live!=null){sample.setText("Stopp USB først.");return;}
        end("Vent på USB-løyve …");
        sample.setText("");
        if (!present(p)) { end("Kopla frå. Søk på nytt."); return; }
        pending = new Port(p.device, p.face, p.in); pending.init=init; int opt=settings.getSelectedItemPosition(); pending.side=opt==8?0:opt>=4?64:60; pending.angle=(opt%4)*90; if(!init)pending.side=-1;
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
        DockService.status="Startar tenesta …";
        try{startForegroundService(new Intent(this,DockService.class)
             .putExtra("device",p.device.getDeviceName()).putExtra("side",p.side).putExtra("angle",p.angle));}
        catch(RuntimeException ex){end("Feil ved start · "+ex.getClass().getSimpleName());}
    }

    private void end(String reason) {
        pending = null;
        if(DockService.live!=null) DockService.live.finishDock(reason); DockService.status=reason;refresh();
        status.setText(reason);
        stop.setEnabled(false);
    }

    private final BroadcastReceiver events = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            if (reply.equals(intent.getAction())) { openSelected(); return; }
            Port p = pending;
            if (p != null && !present(p)) end("Kontrollaren vart kopla frå.");
            scan();
        }
    };

    @Override protected void onStart() {
        super.onStart();
        visible=true;front=this;if(link!=null&&link.stopped)connect(link.tablet,link.adapter,link.peer); audio.registerAudioDeviceCallback(local,null);refresh();total.post(tick);
        IntentFilter f = new IntentFilter(reply);
        f.addAction(UsbManager.ACTION_USB_DEVICE_ATTACHED);
        f.addAction(UsbManager.ACTION_USB_DEVICE_DETACHED);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(events, f, Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(events, f);
        scan();
    }
    @Override protected void onStop() {
        if(link!=null)link.stop();
        visible=false;if(front==this)front=null;audio.unregisterAudioDeviceCallback(local);local.saved=-1;total.removeCallbacks(tick);
        pending=null;
        sample.setText("");
        unregisterReceiver(events);
        super.onStop();
    }
    @Override protected void onDestroy() {
        
        hue.close();
        if(web!=null){((ViewGroup)web.getParent()).removeView(web);web.destroy();}
        super.onDestroy();
    }

    private AudioManager audio;
    private Sound local;
    private TextView diagnostics,total;
    private Spinner settings;
    private final LinearLayout[] pads=new LinearLayout[7];
    private final Runnable tick=new Runnable(){
        public void run(){if(visible){refresh();total.postDelayed(this,150);}}
    };
    TextView linkInfo;
    Link link;
    boolean activeLink(){return visible&&hasWindowFocus();}
    void chooseRole(){
        new android.app.AlertDialog.Builder(this).setTitle("Fjernstyring")
            .setItems(new String[]{"Nettbrett · vis GG-klokka","Telefon · styr med AJAZZ","Kople frå · bruk éi eining"},(d,i)->{
                if(i==2){disconnect();return;}
                choosePeer(i==0);
            }).show();
    }
    boolean requestedTablet;
    void choosePeer(boolean tablet){
        requestedTablet=tablet;
        if(Build.VERSION.SDK_INT>=31&&checkSelfPermission(android.Manifest.permission.BLUETOOTH_CONNECT)!=PackageManager.PERMISSION_GRANTED){
            requestPermissions(new String[]{android.Manifest.permission.BLUETOOTH_CONNECT},81);return;
        }
        try{
            BluetoothManager manager=getSystemService(BluetoothManager.class);
            BluetoothAdapter b=manager==null?null:manager.getAdapter();
            if(b==null||!b.isEnabled()){linkInfo.setText("Slå på Bluetooth og prøv igjen");return;}
            BluetoothDevice[] peers=b.getBondedDevices().toArray(new BluetoothDevice[0]);
            String[] names=new String[peers.length];
            for(int i=0;i<names.length;i++)names[i]=peers[i].getName()+"  ·  "+peers[i].getAddress().substring(12);
            new android.app.AlertDialog.Builder(this).setTitle(peers.length==0?"Par telefon og nettbrett i Android først":tablet?"Vel den para telefonen":"Vel det para nettbrettet")
                .setItems(names,(d,i)->connect(tablet,b,peers[i]))
                .setNeutralButton("Bluetooth-innstillingar",(d,i)->{
                    try{startActivity(new Intent(android.provider.Settings.ACTION_BLUETOOTH_SETTINGS));}
                    catch(Exception e){hint("Opne Bluetooth i Android");}
                }).setNegativeButton("Avbryt",null).show();
        }catch(Exception e){hint("Sjekk Bluetooth-tilgang");}
    }
    @Override public void onRequestPermissionsResult(int id,String[] p,int[] r){
        super.onRequestPermissionsResult(id,p,r);
        if(id==81&&r.length>0&&r[0]==PackageManager.PERMISSION_GRANTED)choosePeer(requestedTablet);
        else if(id==81)linkInfo.setText("Bluetooth krev tilgang til einingar i nærleiken");
    }
    void disconnect(){
        if(link!=null)link.stop();
        link=null;linkInfo.setText("Éi eining");hue.phase="idle";feedbackUntil=0;
    }
    void connect(boolean tablet,BluetoothAdapter b,BluetoothDevice p){
        disconnect();
        link=new Link(this,tablet,b,p);link.start();
        if(tablet)openGG();
    }
    void remoteCommand(int code,Wire w){
        if(web==null||stack.getDisplayedChild()!=1){w.result=3;return;}
        command(code,w);
    }
    void report(int phase,int receipt){
        String v=Wire.phases[phase];
        if(v.equals("idle"))hue.phase="idle";else hue.phase(v);
        if(receipt!=0)hint(receipt==1?"Trykk sendt i GG":receipt==3?"Opne GG-klokka på nettbrettet":"Ikkje tilgjengeleg no");
    }
    void refresh(){
        String bt="";
        if(link!=null){
            link.check();
            if(link.tablet&&(stack.getDisplayedChild()!=1||!hasWindowFocus()))link.wire.phase=0;
            bt=(link.tablet?"Nettbrett":"Telefon")+" · "+link.state;
            if(link.connected)bt+=" · "+Wire.labels[link.wire.phase];
            if(!link.tablet&&feedbackUntil>SystemClock.elapsedRealtime())bt+="\n"+feedback;
            if(!bt.contentEquals(linkInfo.getText()))linkInfo.setText(bt);
        }
        if(hue!=null){
            String t=(hue.auto?"Auto · ":"")+hue.info;
            if(!t.equals(hueInfo.getText().toString()))hueInfo.setText(t);
            if(hueDialogStatus!=null)hueDialogStatus.setText(t);
            if(web!=null&&stack.getDisplayedChild()==1&&visible){
                if(SystemClock.elapsedRealtime()-lastPoll>=350&&!polling){lastPoll=SystemClock.elapsedRealtime();command(0);}
                String line=feedbackUntil>SystemClock.elapsedRealtime()?feedback:link==null?t:bt;
                if(!line.equals(webStatus.getText().toString()))webStatus.setText(line);
            }
        }
        DockService dock=DockService.live;
        status.setText(DockService.status);sample.setText(DockService.detail);
        stop.setEnabled(dock!=null||pending!=null);
        diagnostics.setText(DockService.stats);
        int v=local.volume();
        total.setText("Volum  "+v+" / "+local.max()+"   ·   "+(audio.isMusicActive()?"Lyd aktiv":"Ingen lokal lyd"));
        int selected=dock!=null&&SystemClock.elapsedRealtime()-dock.lastTime<300?dock.lastId:0;
        for(int i=1;i<=6;i++)pads[i].setBackgroundColor(i==selected?0xff156449:0xff10171e);
    }
    void perform(int id){
        if(id!=5){handle(id);return;}
        if(DockService.live!=null)DockService.live.perform(id,-1);
        else try{DockService.detail="Skjerm · "+local.act(id);}
        catch(RuntimeException ex){DockService.detail="Avvist · "+ex.getClass().getSimpleName();}
        refresh();
    }

    static MainActivity front;
    Hue hue;
    ViewFlipper stack;
    TextView hueInfo,hueDialogStatus,webStatus;
    WebView web;
    String script="",feedback="";
    long lastPoll,feedbackUntil,lastAction;
    boolean polling;
    void hint(String msg){
        feedback=msg;feedbackUntil=SystemClock.elapsedRealtime()+2200;
        DockService.detail=msg;
    }
    void handle(int code){
        if(!visible)return;
        if(code>=1&&code<=3){
            if(link!=null&&!link.tablet){
                long now=SystemClock.elapsedRealtime();
                if(!link.connected||now-link.beat>1200){hint("Ingen kontakt med nettbrettet");return;}
                if(now-lastAction>=450&&link.wire.offer(code)){lastAction=now;hint("Vent på svar frå GG …");}
                return;
            }
            if(web==null||stack.getDisplayedChild()!=1){hint("Opne GarasjeGym og gå til treningsklokka");return;}
            command(code);
        }else if(code==4)hue.manual(0);
        else if(code==6)hue.mode(true);
        else if(code==0x50||code==0x51)hue.dim(code==0x51?5:-5);
        else if(code==0x60||code==0x61)hue.manual(hue.scene+(code==0x61?1:-1));
    }
    void hueDialog(){
        ScrollView pane=new ScrollView(this);
        LinearLayout form=column();pane.addView(form);form.setPadding(30,12,30,20);
        label(form,"Same Wi-Fi som Hue Bridge. Skriv inn lokal IP. Trykk på den runde knappen på brua, så på Par.",15);
        EditText ip=new EditText(this);ip.setSingleLine(true);ip.setHint("IP-adressa til Hue Bridge");ip.setText(hue.address());
        ip.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_URI);form.addView(ip);
        hueDialogStatus=label(form,hue.info,16);hueDialogStatus.setTextColor(0xffffbb66);
        button(form,"Par og finn Garasje",v->hue.list(ip.getText().toString().trim(),true));
        button(form,"Sjekk sona på nytt",v->hue.list(ip.getText().toString().trim(),false));
        label(form,"Fargetest slår på begge lysa i Garasje og byter til manuell styring.",14);
        for(int i=0;i<5;i++){int j=i;button(form,Hue.labels[i],v->hue.manual(j));}
        button(form,"Dim ned",v->hue.dim(-10));button(form,"Dim opp",v->hue.dim(10));
        button(form,"Auto · følg GG-klokka",v->hue.mode(true));
        button(form,"Stopp automatikk",v->hue.mode(false));
        button(form,"Gløym lokal kopling",v->new android.app.AlertDialog.Builder(this).setMessage("Slette koplinga på denne eininga?").setPositiveButton("Slett",(d,i)->hue.forget()).setNegativeButton("Avbryt",null).show());
        android.app.AlertDialog dialog=new android.app.AlertDialog.Builder(this).setTitle("Hue · Garasje").setView(pane).setPositiveButton("Ferdig",null).create();
        dialog.setOnDismissListener(d->hueDialogStatus=null);dialog.show();
    }
    static final String URL="https://tibraxtimb.github.io/Garasjegym/";
    void openGG(){
        if(web==null){
            LinearLayout wrap=column();wrap.setBackgroundColor(0xff0c1422);
            wrap.setOnApplyWindowInsetsListener((v,i)->{v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());return i;});
            LinearLayout top=new LinearLayout(this);wrap.addView(top);
            Button back=new Button(this);back.setAllCaps(false);back.setText("‹ Panel");back.setOnClickListener(v->stack.setDisplayedChild(0));top.addView(back);
            webStatus=new TextView(this);webStatus.setTextColor(0xffffbb66);webStatus.setMaxLines(2);webStatus.setTextSize(13);
            top.addView(webStatus,new LinearLayout.LayoutParams(0,-2,1));
            Button lights=new Button(this);lights.setText("Hue");lights.setOnClickListener(v->hueDialog());top.addView(lights);
            web=new WebView(this);
            WebSettings st=web.getSettings();st.setJavaScriptEnabled(true);st.setDomStorageEnabled(true);
            st.setAllowFileAccess(false);st.setAllowContentAccess(false);st.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
            web.setWebChromeClient(new WebChromeClient());
            web.setWebViewClient(new WebViewClient(){
                @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){
                    if(!r.isForMainFrame())return false;
                    if(r.getUrl().toString().startsWith(URL))return false;
                    hint("Ekstern navigasjon er sperra");return true;
                }
                @Override public void onReceivedError(WebView w,WebResourceRequest req,WebResourceError err){
                    if(req.isForMainFrame())hint("GG manglar nett. Opne på nytt.");
                }
            });
            wrap.addView(web,new LinearLayout.LayoutParams(-1,0,1));stack.addView(wrap);web.loadUrl(URL);
        }else if(web.getUrl()==null||!web.getUrl().startsWith(URL))web.loadUrl(URL);
        stack.setDisplayedChild(1);web.requestApplyInsets();
    }
    @Override public void onBackPressed(){
        if(stack.getDisplayedChild()==1)stack.setDisplayedChild(0);else super.onBackPressed();
    }
    void command(int op){command(op,null);}
    void command(int op,Wire remote){
        String u=web.getUrl();
        if(u==null||!u.startsWith(URL)||script.isEmpty()||!hasWindowFocus()){if(remote!=null)remote.result=2;return;}
        if(op==0)polling=true;
        else{
            long now=SystemClock.elapsedRealtime();if(now-lastAction<450){if(remote!=null)remote.result=2;return;}lastAction=now;
        }
        web.evaluateJavascript(script+"("+op+")",value->{
            if(op==0)polling=false;
            if(!visible||stack.getDisplayedChild()!=1||value==null)return;
            String v=value.replace("\"","");
            if(remote!=null)remote.result=v.equals("sent")?1:v.equals("idle")?3:2;
            if(op>0){hint(v.equals("sent")?"Sendt til GG":v.equals("idle")?"Opne treningsklokka":"Ikkje tilgjengeleg no");return;}
            if(v.matches("prepare|work|rest|paused|ready|done|idle")){
                if(link!=null&&link.tablet)link.wire.setPhase(v);
                else if(v.equals("idle"))hue.phase="idle";else hue.phase(v);
            }
        });
    }
}
