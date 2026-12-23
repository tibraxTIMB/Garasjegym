package no.garasjegym.probe;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Typeface;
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
        boolean init; final UsbDevice device;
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
        label(body, "GG Leitstand  /  B03", 24).setTextColor(0xffffae59);
        button(body, "Søk etter USB-einingar", v -> { end("Vel ein inngang for å starte."); scan(); });
        choices = column();
        body.addView(choices);
        status = label(body, "Vel ein inngang for å starte.", 17);
        status.setTextColor(0xff8ce5bf);
        stop = button(body, "Stopp lesing", v -> end("Lesinga er stoppa."));
        stop.setEnabled(false);
        total=label(body,"Godkjende trykk   0",23);
        total.setTextColor(0xffffae59);
        for(int i=0;i<12;i+=3){
            LinearLayout row=new LinearLayout(this);body.addView(row);
            for(int j=i;j<i+3;j++){
                TextView cell=label(row,"",15);
                cell.setGravity(17);
                LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,-2,1);
                lp.setMargins(4,4,4,4);cell.setLayoutParams(lp);tiles[j]=cell;
            }
        }
        button(body,"Nullstill teljarar", v->{ epoch++; draw(new InputFilter()); });
        sample = label(body, "", 13);
        sample.setTypeface(Typeface.MONOSPACE);
        draw(new InputFilter());
        label(body,"Trykk fem gonger på same knapp med eitt sekund mellom. Slepp heilt opp. Hjulrotasjon blir vist separat. Tala er sorterte etter kode, plasseringa er førebels.",14);
        sample.setTextIsSelectable(true);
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
                    button(choices, "Aktiver panel og test", v ->
                        new android.app.AlertDialog.Builder(this)
                        .setTitle("Prøve aktiv oppstart?")
                        .setMessage("Dette kan tømme ikon på skjermane og setje lysstyrken til 65 %. Du kan måtte laste inn att profilen i Stream Dock. Avbryt om du vil behalde visinga. Ingen fastvare blir installert.")
                        .setPositiveButton("Aktiver", (d0,which)->select(p,true))
                        .setNegativeButton("Avbryt",null).show());
                    button(choices, "Berre lytt · " + p.label(), v -> select(p,false));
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
        pending = new Port(p.device, p.face, p.in); pending.init=init;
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
        active = null;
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
        visible = true;
        IntentFilter f = new IntentFilter(reply);
        f.addAction(UsbManager.ACTION_USB_DEVICE_ATTACHED);
        f.addAction(UsbManager.ACTION_USB_DEVICE_DETACHED);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(events, f, Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(events, f);
        scan();
    }
    @Override protected void onStop() {
        visible = false;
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
        return true;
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
                runOnUiThread(() -> { if (active == p) status.setText((p.init?"6/6 sende · ":"Passiv · ")+p.label()+"\nTrykk på ein knapp no."); });
                ByteBuffer bytes = ByteBuffer.allocateDirect(512);
                long reports = 0, last = 0, displayed = 0;
                boolean queued = false;
                long start=SystemClock.elapsedRealtime(), lastHint=0;
                InputFilter f=new InputFilter();
                int generation=epoch;
                runOnUiThread(()->{if(active==p)draw(new InputFilter());});
                try {
                    while (active == p) {
                        if(generation!=epoch){generation=epoch;f=new InputFilter();displayed=reports;last=0;}
                        if (!queued) {
                            bytes.clear();
                            if (!req.queue(bytes)) break;
                            queued = true;
                        }
                        try {
                            if (link.requestWait(250) != req) break;
                        } catch (TimeoutException idle) {
                            if (!present(p)) break;
                            long seconds=(SystemClock.elapsedRealtime()-start)/1000;
                            if(reports==0 && seconds!=lastHint){
                                lastHint=seconds;
                                tell(p,(p.init?"6/6 sende":"Passiv")+" · IN 2 · "+seconds+" s · 0 rapportar"+(seconds>=10?"\nIngen svar. Noter om lyset endra seg.":"\nTrykk på ein knapp og vri eit hjul."));
                            }
                            if (reports != displayed) {
                                publish(p,f,generation);
                                displayed = reports;
                            }
                            continue;
                        }
                        queued = false;
                        int n = bytes.position();
                        if (n <= 0) continue;
                        if(generation!=epoch){generation=epoch;f=new InputFilter();last=0;}
                        reports++;
                        long now = SystemClock.elapsedRealtime();
                        f.accept(bytes,n,now);
                        if (now - last < 80 && reports > 1) continue;
                        last = now;
                        publish(p,f,generation);
                        displayed = reports;
                    }
                } finally { if (queued) req.cancel(); }
            } finally { req.close(); }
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

    private volatile int epoch;
    private TextView total;
    private final TextView[] tiles=new TextView[12];
    private void publish(Port p,InputFilter f,int gen){
        int[] c=f.counts.clone();int n=f.accepted,latest=f.latest;String str=f.summary();
        runOnUiThread(()->{
            if(active!=p||gen!=epoch)return;
            status.setText("Tek imot USB-data · siste trykk i grønt");
            paint(n,c,latest,str);
        });
    }
    private void draw(InputFilter f){paint(0,f.counts,-1,f.summary());}
    private void paint(int n,int[] c,int latest,String str){
        total.setText("Godkjende trykk   "+n);
        for(int j=0;j<12;j++){
            int k=InputFilter.keys[j];
            tiles[j].setText(String.format(Locale.ROOT,"%02X  ·  %d",k,c[k]));
            tiles[j].setBackgroundColor(k==latest?0xff116644:0xff20364b);
        }
        sample.setText(str);
    }
}
