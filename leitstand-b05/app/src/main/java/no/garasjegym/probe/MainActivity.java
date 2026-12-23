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
        label(body,"GG Leitstand   /   B05",24).setTextColor(0xffffae59);
        label(body,"Start Spotify på denne eininga først. USB held fram ved appbyte. Trykk Stopp USB når du er ferdig.",15);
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
        label(body,"Snakk dempar medievolumet. Trykk igjen for å gå tilbake på same lydutgang. Manuell volumendring avbryt tilbakeføring. Alle hjula styrer medievolum i denne testen.",14);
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
                        .setMessage("B05 held kontakten i bakgrunnen, styrer den aktive mediespelaren og kan byte ut ikon på skjermane og setje lysstyrken til 65 %. Du kan måtte laste inn att profilen i Stream Dock. Avbryt om du vil behalde visinga. Ingen fastvare blir installert.")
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
        visible=true; audio.registerAudioDeviceCallback(local,null);refresh();total.post(tick);
        IntentFilter f = new IntentFilter(reply);
        f.addAction(UsbManager.ACTION_USB_DEVICE_ATTACHED);
        f.addAction(UsbManager.ACTION_USB_DEVICE_DETACHED);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(events, f, Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(events, f);
        scan();
    }
    @Override protected void onStop() {
        visible=false;audio.unregisterAudioDeviceCallback(local);local.saved=-1;total.removeCallbacks(tick);
        pending=null;
        sample.setText("");
        unregisterReceiver(events);
        super.onStop();
    }
    @Override protected void onDestroy() {
        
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
    void refresh(){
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
        if(DockService.live!=null)DockService.live.perform(id,-1);
        else try{DockService.detail="Skjerm · "+local.act(id);}
        catch(RuntimeException ex){DockService.detail="Avvist · "+ex.getClass().getSimpleName();}
        refresh();
    }
}
