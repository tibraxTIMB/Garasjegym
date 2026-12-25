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
    
    private final String reply = "no.garasjegym.start.USB." + UUID.randomUUID();
    private UsbManager usb;
    private LinearLayout choices;
    private TextView status, sample;
    private Button stop;
    private Port pending;
    private long asked;
    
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
        int pad = Math.round(12 * getResources().getDisplayMetrics().density);
        LinearLayout shell=column();shell.setBackgroundColor(ink);
        shell.setOnApplyWindowInsetsListener((v, insets) -> {
            v.setPadding(pad + insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                pad + insets.getSystemWindowInsetRight(), pad + insets.getSystemWindowInsetBottom());
            return insets;
        });
        body.setBackgroundColor(ink);getWindow().setStatusBarColor(ink);getWindow().setNavigationBarColor(ink);
        audio=getSystemService(AudioManager.class);local=new Sound(audio);setVolumeControlStream(STREAM_MUSIC);
        Deck.timerOpen=false;hue=Hue.shared(this);build(body,shell);shell.addView(page,new LinearLayout.LayoutParams(-1,0,1));
        refresh();
        stack=new ViewFlipper(this);pages=new ViewFlipper(this);pages.addView(hub());pages.addView(shell);stack.addView(pages);setContentView(stack);
        try(java.io.InputStream in=getAssets().open("gg.js");java.util.Scanner sc=new java.util.Scanner(in,"UTF-8")){
            sc.useDelimiter("\\A");script=sc.next();
        }catch(Exception e){status.setText("Kan ikkje laste GG-styring");}
        prefs=getSharedPreferences("row",MODE_PRIVATE);
        if(state==null)enter(getIntent());
        getWindow().getDecorView().post(this::installShortcuts);
    }
    SharedPreferences prefs;
    void installShortcuts(){
        try{
            android.content.pm.ShortcutManager manager=getSystemService(android.content.pm.ShortcutManager.class);
            if(manager==null||manager.isRateLimitingActive())return;
            String[] ids={"wod","bike","row","control"};
            String[] labels={"GarasjeGym","Sykling","Roing","Control"};
            int[] icons={R.drawable.weights,R.drawable.cycle,R.drawable.rower,R.drawable.sliders};
            int count=Math.min(ids.length,manager.getMaxShortcutCountPerActivity());
            if(count==0||manager.getDynamicShortcuts().size()==count)return;
            java.util.List<android.content.pm.ShortcutInfo> items=new java.util.ArrayList<>();
            for(int n=0;n<count;n++){
                Intent i=new Intent(this,MainActivity.class).setAction("no.garasjegym.start."+ids[n]);
                items.add(new android.content.pm.ShortcutInfo.Builder(this,ids[n])
                    .setShortLabel(labels[n]).setRank(n)
                    .setIcon(android.graphics.drawable.Icon.createWithResource(this,icons[n]))
                    .setIntent(i).build());
            }
            manager.setDynamicShortcuts(items);
        }catch(RuntimeException unavailable){android.util.Log.w("GG Heim","Snarvegar er utilgjengelege",unavailable);}
    }
    void pin(){
        try{
            android.appwidget.AppWidgetManager m=android.appwidget.AppWidgetManager.getInstance(this);
            if(m.isRequestPinAppWidgetSupported()&&m.requestPinAppWidget(
                new ComponentName(this,GymWidget.class),null,null))return;
        }catch(RuntimeException e){android.util.Log.i("GG Heim","Bruk widgetmenyen");}
        Toast.makeText(this,"Hald inne på startskjermen og vel Widgetar → GG Heim.",Toast.LENGTH_LONG).show();
    }
    ViewFlipper pages;
    Button dockState;
    void home(){
        pages.setDisplayedChild(0);
        stack.setDisplayedChild(0);
        pages.requestApplyInsets();
    }
    void panel(){
        pages.setDisplayedChild(1);
        stack.setDisplayedChild(0);
        pages.requestApplyInsets();
    }
    LinearLayout hub(){
        LinearLayout h=column();
        h.setBackgroundColor(ink);
        h.setOnApplyWindowInsetsListener((v,i)->{
            int pad=dp(getResources().getConfiguration().screenWidthDp>=600?22:10);
            v.setPadding(i.getSystemWindowInsetLeft()+pad,i.getSystemWindowInsetTop()+dp(4),
                i.getSystemWindowInsetRight()+pad,i.getSystemWindowInsetBottom()+dp(4));
            return i;
        });
        LinearLayout top=row(h);
        TextView title=label(top,"GG  HEIM",16);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setLetterSpacing(.08f);
        weight(title,1);
        button(top,"+ Widget",v->pin());
        dockState=button(top,"AJAZZ",v->usbSetup());
        LinearLayout first=hubRow(h),second=hubRow(h);
        tile(first,0,"GarasjeGym","WOD og treningslogg",v->openGG());
        tile(first,1,"Sykling","PURE ERG",v->bike());
        tile(second,2,"Roing","Concept2 PM5",v->perform(43));
        tile(second,3,"Control","Ajazz og innstillingar",v->panel());
        LinearLayout tools=row(h);
        weight(button(tools,"Musikk",v->musicMenu()),1);
        weight(button(tools,"Lys",v->hueDialog()),1);
        return h;
    }
    LinearLayout hubRow(LinearLayout box){
        LinearLayout r=row(box);
        r.setLayoutParams(new LinearLayout.LayoutParams(-1,0,1));
        return r;
    }
    void tile(LinearLayout box,int icon,String title,String detail,View.OnClickListener click){
        LinearLayout t=column();
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,-1,1);
        int gap=dp(4);
        lp.setMargins(gap,gap,gap,gap);
        box.addView(t,lp);
        t.setGravity(android.view.Gravity.CENTER);
        t.setPadding(dp(3),dp(4),dp(3),dp(4));
        t.setBackground(new android.graphics.drawable.RippleDrawable(
            android.content.res.ColorStateList.valueOf(0x4068debd),
            bg(icon==0?0xff30241c:card,icon==0?orange:line,18),null));
        t.setContentDescription(title+", "+detail);
        t.setFocusable(true);
        t.setOnClickListener(click);
        ImageView pict=new ImageView(this);
        pict.setImageResource(new int[]{R.drawable.weights,R.drawable.cycle,R.drawable.rower,R.drawable.sliders}[icon]);
        pict.setScaleType(ImageView.ScaleType.FIT_CENTER);
        pict.setAdjustViewBounds(true);
        pict.setMaxHeight(dp(52));
        pict.setColorFilter(icon==0?orange:mint);
        t.addView(pict,new LinearLayout.LayoutParams(dp(50),dp(42)));
        TextView name=label(t,title,22);
        name.setTypeface(Typeface.DEFAULT_BOLD);
        name.setGravity(17);
        name.setMaxLines(1);name.setPadding(0,0,0,0);
        name.setAutoSizeTextTypeUniformWithConfiguration(11,24,1,android.util.TypedValue.COMPLEX_UNIT_SP);
        name.setLayoutParams(new LinearLayout.LayoutParams(-1,dp(38)));
        TextView sub=label(t,detail,13);
        sub.setTextColor(muted);
        sub.setGravity(17);
        sub.setPadding(0,0,0,0);
        sub.setMaxLines(2);
        t.addOnLayoutChangeListener((view,l,u,r,b,ol,ou,or,ob)->{
            int height=b-u;
            pict.setVisibility(height>=dp(136)?View.VISIBLE:View.GONE);
            sub.setVisibility(height>=dp(92)&&r-l>=dp(145)&&getResources().getConfiguration().fontScale<=1.35f?View.VISIBLE:View.GONE);
        });
    }
    void enter(Intent intent){
        String action=intent.getAction();
        if("no.garasjegym.start.wod".equals(action))openGG();
        if("no.garasjegym.start.control".equals(action))panel();
        if("no.garasjegym.start.bike".equals(action))bike();
        if("no.garasjegym.start.row".equals(action)){if(pm==null)pm=new Rower(this);pm.show();}
        if(UsbManager.ACTION_USB_DEVICE_ATTACHED.equals(action)&&deck.p.getBoolean("usbGym",false))openGG();
        if(Intent.ACTION_MAIN.equals(action)&&!Deck.timerOpen)home();
    }
    @Override protected void onNewIntent(Intent i){
        super.onNewIntent(i);setIntent(i);enter(i);
        if(UsbManager.ACTION_USB_DEVICE_ATTACHED.equals(i.getAction())){scan();resumeDock();}
    }

    LinearLayout column() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        return box;
    }

    TextView label(LinearLayout box, String text, int size) {
        TextView t = new TextView(this);
        t.setText(text);
        t.setTextSize(size);
        t.setTextColor(0xffe4ecf8);
        t.setPadding(0, dp(5), 0, dp(5));
        box.addView(t);
        return t;
    }

    Button button(LinearLayout box, String text, View.OnClickListener onClick) {
        Button b = new Button(this);
        b.setText(text);
        b.setAllCaps(false);
        b.setOnClickListener(onClick);
        b.setTextSize(14);b.setTextColor(0xffe9f1fc);b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setMinWidth(0);b.setMinimumWidth(0);b.setPadding(dp(7),dp(6),dp(7),dp(6));b.setMinHeight(dp(46));b.setMinimumHeight(dp(46));b.setElevation(0);
        b.setBackground(new android.graphics.drawable.RippleDrawable(android.content.res.ColorStateList.valueOf(0x4068debd),bg(0xff1b2b40,line,13),null));
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(box.getOrientation()==1?-1:-2,-2);lp.setMargins(0,dp(3),0,dp(3));box.addView(b,lp);
        return b;
    }

    Port candidate;boolean startingDock;
    int requestedId=-1;
    final Runnable reconnectDock=()->{if(visible){scan();resumeDock();}};
    void resumeDock(){
        if(!visible||candidate==null||pending!=null||startingDock||DockService.live!=null||!deck.p.getBoolean("resumeDock",false))return;
        if(!usb.hasPermission(candidate.device)&&requestedId==candidate.device.getDeviceId())return;
        select(candidate,deck.p.getBoolean("icons",false));
    }
    private void scan() {
        candidate=null;
        choices.removeAllViews();
        if (usb == null || !getPackageManager().hasSystemFeature(PackageManager.FEATURE_USB_HOST)) {
            label(choices, "Eininga melder ikkje støtte for USB-vert.", 16);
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
                    Port p = new Port(d, i, e);candidate=p;
                    button(choices, "Start AJAZZ · behald ikon", v -> select(p,false));
                    button(choices, "Start med nye GG-ikon", v ->
                        new android.app.AlertDialog.Builder(this)
                        .setTitle("Aktivere AJAZZ?")
                        .setMessage("GG Heim held kontakten i bakgrunnen, styrer den aktive mediespelaren og kan byte ut ikon på skjermane og setje vald skjermlysstyrke. Du kan måtte laste inn att profilen i Stream Dock. Avbryt om du vil behalde visinga. Ingen fastvare blir installert.")
                        .setPositiveButton("Aktiver", (d0,which)->select(p,true))
                        .setNegativeButton("Avbryt",null).show());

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
        if(DockService.live!=null){Toast.makeText(this,"Stopp USB før ny oppstart",0).show();return;}
        deck.p.edit().putBoolean("icons",init).putBoolean("resumeDock",true).apply();
        put("rotation",settings.getSelectedItemPosition());
        end("Vent på USB-løyve …");
        DockService.detail="Godkjenn USB-tilgang på eininga";
        if (!present(p)) { end("Kopla frå. Søk på nytt."); return; }
        pending = new Port(p.device, p.face, p.in); pending.init=init; int opt=settings.getSelectedItemPosition(); pending.side=opt==8?0:opt>=4?64:60; pending.angle=(opt%4)*90; if(!init)pending.side=-1;asked=SystemClock.elapsedRealtime();
        stop.setEnabled(true);
        try {
            if (usb.hasPermission(p.device)) { openSelected(); return; }
            Intent action = new Intent(reply).setPackage(getPackageName());
            PendingIntent ask = PendingIntent.getBroadcast(this, 0, action,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_ONE_SHOT);
            requestedId=p.device.getDeviceId();usb.requestPermission(p.device, ask);
        } catch (RuntimeException ex) {
            end("Fekk ikkje be om USB-løyve.");
        }
    }

    private void openSelected() {
        Port p = pending;
        pending = null;
        if (!visible || p == null) return;
        if (!present(p) || !usb.hasPermission(p.device)) { end("Ingen tilgang. Vel inngangen på nytt."); return; }
        startingDock=true;total.postDelayed(()->startingDock=false,1500);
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
            if(UsbManager.ACTION_USB_DEVICE_DETACHED.equals(intent.getAction()))requestedId=-1;
            total.removeCallbacks(reconnectDock);
            total.postDelayed(reconnectDock,1800);
            Port p = pending;
            if (p != null && !present(p)) end("Kontrollaren vart kopla frå.");
            scan();resumeDock();
        }
    };

    @Override protected void onStart() {
        super.onStart();
        hue.foreground(true);visible=true;front=this;if(ggFailed&&web!=null){retries=0;retryGG.run();} audio.registerAudioDeviceCallback(local,null);refresh();total.post(tick);
        IntentFilter f = new IntentFilter(reply);
        f.addAction(UsbManager.ACTION_USB_DEVICE_ATTACHED);
        f.addAction(UsbManager.ACTION_USB_DEVICE_DETACHED);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(events, f, Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(events, f);
        scan();resumeDock();
    }
    @Override protected void onStop() {
        hue.foreground(false);
        total.removeCallbacks(reconnectDock);
        if(web!=null)CookieManager.getInstance().flush();
        cancelGym();songTicket++;visible=false;if(front==this)front=null;audio.unregisterAudioDeviceCallback(local);local.saved=-1;total.removeCallbacks(tick);
        sample.setText("");
        unregisterReceiver(events);
        super.onStop();
    }
    @Override protected void onDestroy() {
        

        if(web!=null){web.removeCallbacks(retryGG);((ViewGroup)web.getParent()).removeView(web);web.destroy();}
        total.removeCallbacks(playerTick);if(mixer!=null)mixer.dismiss();
        if(pm!=null)pm.close();
        super.onDestroy();
    }

    private AudioManager audio;
    private Sound local;
    private TextView diagnostics,total;
    private Spinner settings;
    String shown=""; Face face; boolean editMode=false; Button editToggle;
    private final Runnable tick=new Runnable(){
        public void run(){if(visible){refresh();total.postDelayed(this,150);}}
    };
    void showText(TextView v,String value){if(!value.contentEquals(v.getText()))v.setText(value);}
    void refresh(){
        if(deck!=null&&!shown.equals(deck.stamp()))drawPads();
        if(hue!=null){
            hue.pollMotion(SystemClock.elapsedRealtime(),motionStatus!=null);
            if(motionStatus!=null)showText(motionStatus,hue.sensorName()+(hue.motionInfo.isEmpty()?"":" · "+hue.motionInfo));
            String t=(hue.auto?"Auto · ":"")+hue.info;
            if(!t.equals(hueInfo.getText().toString()))hueInfo.setText(t);
            if(hueDialogStatus!=null)hueDialogStatus.setText(t);
            if(web!=null&&visible&&(stack.getDisplayedChild()==1||hue.auto||Deck.timerOpen)){
                if(SystemClock.elapsedRealtime()-lastPoll>=350&&!polling){lastPoll=SystemClock.elapsedRealtime();command(0);}
                showText(quickAuto,hue.auto?"Auto på":"Auto av");quickAuto.setTextColor(hue.auto?mint:muted);
                String line=ggFailed?"Prøv att":gate.signingIn?"Spotify":"Økt  ⌄";
                if(!line.equals(webStatus.getText().toString()))webStatus.setText(line);
            }
        }
        if(pending!=null&&visible&&hasWindowFocus()){
            if(usb.hasPermission(pending.device)){openSelected();}
            else if(SystemClock.elapsedRealtime()-asked>30000){end("USB-løyve manglar. Trykk Start på nytt.");return;}
        }
        DockService dock=DockService.live;
        trainingTick();
        if(dockState!=null){showText(dockState,dock!=null?"●  AJAZZ":"AJAZZ  +");dockState.setTextColor(dock!=null?mint:muted);}
        showText(usbBadge,dock!=null?"●  AJAZZ":"AJAZZ  +");
        showText(status,DockService.status);showText(sample,DockService.detail);
        stop.setEnabled(dock!=null||pending!=null||deck.p.getBoolean("resumeDock",false));
        showText(diagnostics,DockService.stats);
        int v=local.volume();
        if(!dragging){volume.setMax(local.max());volume.setProgress(v);}
        showText(total,"VOLUM   "+v+" / "+local.max()+((DockService.live!=null?DockService.live.sound:local).damped()?"   •   DEMPA":audio.isMusicActive()?"   •   SPELAR":""));
        int selected=dock!=null&&SystemClock.elapsedRealtime()-dock.lastTime<300?dock.lastId:0;
        face.pulse(deck.slot(selected));
    }
    void testSound(int id){
        if(DockService.live!=null)DockService.live.perform(id,-1);
        else try{DockService.detail="Skjerm · "+local.act(id);}
        catch(RuntimeException e){DockService.detail="Lyd avvist · "+e.getClass().getSimpleName();}
        refresh();
    }
    Deck deck;
    Session session=new Session();
    LinearLayout keysBox,profiles,rootContent,left,right,usbBox;
    TextView clock,counts,usbBadge,profileHint;
    SeekBar volume;
    boolean dragging;

    int glow;
    static final int ink=0xff09111d,card=0xff101b2a,line=0xff27384d,muted=0xffa3b5cb,orange=0xffffad52,mint=0xff68debd;
    int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    android.graphics.drawable.GradientDrawable bg(int color,int stroke,int radius){
        android.graphics.drawable.GradientDrawable d=new android.graphics.drawable.GradientDrawable();
        d.setCornerRadius(dp(radius));d.setColor(color);d.setStroke(dp(1),stroke);return d;
    }
    LinearLayout row(LinearLayout parent){
        LinearLayout r=new LinearLayout(this);r.setGravity(16);parent.addView(r,new LinearLayout.LayoutParams(-1,-2));return r;
    }
    void weight(View v,int w){LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,-2,w);lp.setMargins(dp(3),dp(3),dp(3),dp(3));v.setLayoutParams(lp);}
    LinearLayout block(LinearLayout parent){
        LinearLayout a=column();a.setPadding(dp(12),dp(9),dp(12),dp(9));a.setBackground(bg(card,line,18));
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);lp.setMargins(0,dp(5),0,dp(5));parent.addView(a,lp);return a;
    }
    TextView cap(LinearLayout b,String t){TextView x=label(b,t,11);x.setLetterSpacing(.12f);x.setTextColor(muted);x.setTypeface(Typeface.DEFAULT_BOLD);return x;}
    Button mini(LinearLayout b,String name,View.OnClickListener fn){Button x=button(b,name,fn);weight(x,1);return x;}
    void accent(Button b){b.setBackground(bg(orange,orange,13));b.setTextColor(ink);}
    void fit(){
        boolean wide=getResources().getConfiguration().screenWidthDp>=740;
        rootContent.setOrientation(wide?0:1);
        for(LinearLayout pane:new LinearLayout[]{left,right}){
            LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(wide?0:-1,-2,wide?1:0);
            if(wide)lp.setMargins(dp(6),0,dp(6),0);pane.setLayoutParams(lp);
        }
    }
    @Override public void onConfigurationChanged(android.content.res.Configuration cfg){super.onConfigurationChanged(cfg);if(rootContent!=null)fit();if(web!=null)web.post(this::applyWebType);}
    void build(LinearLayout body,LinearLayout shell){
        deck=new Deck(this);
        Sound.direct=deck.p.getBoolean("direct",false);Sound.step=deck.p.getInt("step",1);Sound.duck=deck.p.getInt("duck",15);
        session.seconds=deck.p.getInt("rest",90);session.sets=deck.p.getInt("sets",0);session.reps=deck.p.getInt("reps",0);
        LinearLayout header=row(shell);
        TextView logo=label(header,"‹ Heim",15);logo.setTypeface(Typeface.DEFAULT_BOLD);logo.setLetterSpacing(.06f);weight(logo,1);logo.setOnClickListener(v->home());logo.setMinHeight(dp(48));logo.setGravity(16);logo.setFocusable(true);
        button(header,"Musikk",v->musicMenu());jumpGG=button(header,"GG  ›",v->openGG());jumpGG.setTextColor(orange);jumpGG.setMinWidth(dp(48));jumpGG.setContentDescription("Opne GarasjeGym");
        usbBadge=button(header,"AJAZZ",v->usbSetup());usbBadge.setTextColor(mint);
        rootContent=new LinearLayout(this);body.addView(rootContent);left=column();right=column();rootContent.addView(left);rootContent.addView(right);fit();
        Button launch=button(left,"ϟ   Start trening",v->startGym());
        launch.setTextColor(orange);launch.setContentDescription("Start trening med GG, Hue og Spotify");
        profiles=column();left.addView(profiles);keysBox=column();left.addView(keysBox);
        profileHint=label(left,"Musikk   ·   Lys   ·   WOD",14);profileHint.setTextColor(mint);
        
        CheckBox showBar=new CheckBox(this);showBar.setText("Vis Control og lys øvst i GG");
        showBar.setTextColor(muted);showBar.setTextSize(13);showBar.setChecked(deck.p.getBoolean("gymBar",true));
        showBar.setOnCheckedChangeListener((v,on)->setGymBar(on));
        
        status=label(left,"",13);status.setTextColor(mint);sample=label(left,"",14);sample.setTextColor(orange);
        drawPads();
        LinearLayout erg=row(right);mini(erg,"Roing · PM5",v->perform(43));mini(erg,"PURE ERG",v->perform(44));
        LinearLayout training=block(right),head=row(training);
        weight(cap(head,"LOKAL TRENING"),1);button(head,"Tilpass",v->trainSettings());
        LinearLayout data=row(training);
        counts=label(data,"",20);counts.setTypeface(Typeface.DEFAULT_BOLD);weight(counts,1);
        clock=label(data,"",29);clock.setTypeface(Typeface.MONOSPACE,1);clock.setTextColor(orange);clock.setOnClickListener(v->{if(session.end==0)perform(26);else hint("Kvileklokka går");});
        LinearLayout sets=row(training);
        mini(sets,"+ Sett",v->perform(5));mini(sets,"+ Rep",v->perform(30));restButton=mini(sets,"Kvile",v->perform(session.end==0?7:8));
        LinearLayout music=block(right);
        LinearLayout mh=row(music);total=cap(mh,"");weight(total,1);button(mh,"Musikk",v->musicMenu());button(mh,"Lyd",v->soundSettings());
        volume=new SeekBar(this);music.addView(volume,new LinearLayout.LayoutParams(-1,dp(42)));
        volume.setProgressTintList(android.content.res.ColorStateList.valueOf(orange));volume.setThumbTintList(android.content.res.ColorStateList.valueOf(orange));
        volume.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener(){
            public void onProgressChanged(SeekBar s,int n,boolean user){
                if(user)try{local.saved=-1;if(DockService.live!=null)DockService.live.sound.saved=-1;audio.setStreamVolume(STREAM_MUSIC,n,0);}
                catch(Exception e){hint("Android avviste volumendringa");}
            }
            public void onStartTrackingTouch(SeekBar s){dragging=true;}
            public void onStopTrackingTouch(SeekBar s){dragging=false;}
        });
        LinearLayout media=row(music);
        for(int n:new int[]{11,12,13,15}){
            Button b=mini(media,n==12?"Spel / pause":Deck.names[n],v->perform(n));b.setTextSize(13);
        }
        LinearLayout light=block(right),lh=row(light);weight(cap(lh,"HUE   /   GARASJE"),1);button(lh,"Lys",v->hueDialog());
        hueInfo=label(light,"",14);hueInfo.setTextColor(mint);
        LinearLayout scenes=row(light);mini(scenes,"Arbeid",v->perform(19));mini(scenes,"Kvile",v->perform(20));mini(scenes,"Auto",v->perform(22));
        usbBox=column();accent(button(usbBox,"Kalibrer alle tre hjula",v->wheelSetup()));usbBox.addView(showBar);
        CheckBox systemText=new CheckBox(this);
        systemText.setText("Bruk tekststorleiken frå Android i GarasjeGym");
        systemText.setTextColor(muted);systemText.setTextSize(13);
        systemText.setChecked(deck.p.getBoolean("systemText",false));
        systemText.setOnCheckedChangeListener((v,on)->{
            deck.p.edit().putBoolean("systemText",on).apply();
            applyWebType();
        });
        usbBox.addView(systemText);choices=column();usbBox.addView(choices);diagnostics=label(usbBox,"USB 0",14);
        stop=button(usbBox,"Stopp USB",v->{deck.p.edit().putBoolean("resumeDock",false).apply();end("USB stoppa.");});button(usbBox,"Søk på nytt",v->scan());
        button(usbBox,"Lær hovudhjulet · vri mot høgre",v->{if(DockService.live!=null){DockService.live.learn();Toast.makeText(this,"Vri eitt hakk mot høgre",0).show();}else Toast.makeText(this,"Start AJAZZ først",0).show();});
        android.widget.CheckBox startGym=new android.widget.CheckBox(this);
        startGym.setText("Opna GG ved tilkopling av AJAZZ");
        startGym.setChecked(deck.p.getBoolean("usbGym",false));
        startGym.setOnCheckedChangeListener((v,on)->deck.p.edit().putBoolean("usbGym",on).apply());
        usbBox.addView(startGym);
        label(usbBox,"Bruk berre på di eiga eining. Logg ut i GG før du låner bort brettet.",13);
        cap(usbBox,"IKON VED NESTE OVERFØRING");
        settings=spinner(usbBox,new String[]{"60 px · 0°","60 px · 90°","60 px · 180°","60 px · 270°","64 px · 0°","64 px · 90°","64 px · 180°","64 px · 270°"},deck.p.getInt("rotation",0));
        slider(usbBox,"Skjermlys",10,100,deck.p.getInt("lcd",65),v->put("lcd",v));
        label(usbBox,"Vel Start med nye GG-ikon for automatisk ikonbyte. Appen hugsar valet når du koplar til igjen. Stopp USB slår av automatisk oppstart.",14);
    }
    void put(String key,int n){deck.p.edit().putInt(key,n).apply();}
    void mode(int index){
        deck.choose(index);drawPads();hint(Deck.titles[index]+" · "+(hue.auto?"Auto GG":"Manuelt lys"));
    }
    void songList(){
        LinearLayout tracks=block(keysBox);
        LinearLayout title=row(tracks);
        weight(cap(title,"SPOTIFY   /   SNARVEGAR"),1);
        button(title,"Att",v->mode(deck.lastTraining()));
        for(int i=0;i<5;i++){
            int n=i;
            LinearLayout lineRow=row(tracks);
            lineRow.setBackground(bg(0xff132436,line,12));
            LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);lp.setMargins(0,dp(3),0,dp(3));lineRow.setLayoutParams(lp);
            ImageView img=new ImageView(this);
            img.setImageBitmap(Icons.icon(Deck.symbols[50+i],Deck.colors[new int[]{0,2,1,3,4}[i]],84,0));
            img.setPadding(dp(8),dp(8),dp(8),dp(8));
            lineRow.addView(img,new LinearLayout.LayoutParams(dp(48),dp(48)));
            LinearLayout names=column();lineRow.addView(names);weight(names,1);
            TextView name=label(names,Tracks.title(deck,n),15);name.setTypeface(Typeface.DEFAULT_BOLD);name.setPadding(0,dp(6),0,0);
            TextView by=label(names,Tracks.artist(deck,n),12);by.setTextColor(muted);by.setPadding(0,0,0,dp(6));
            lineRow.setContentDescription("Vel "+Tracks.title(deck,n)+" via GG");
            lineRow.setOnClickListener(v->{if(editMode)editSong(n);else Tracks.open(this,n);});
            
            Button b=button(lineRow,"Endra",v->editSong(n));b.setTextSize(12);b.setTextColor(mint);b.setContentDescription("Endra "+Tracks.title(deck,n));
        }
        label(tracks,"Brukar Spotify i GG. Kople til der først. Du blir verande i Control.",13).setTextColor(muted);
    }
    EditText trackField(LinearLayout f,String heading,String value,int length){
        cap(f,heading);
        EditText field=new EditText(this);field.setTextColor(0xfff0f6ff);field.setSingleLine();
        field.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(length)});
        field.setText(value);field.setSelectAllOnFocus(true);field.setTextSize(15);f.addView(field);return field;
    }
    void editSong(int n){
        LinearLayout f=column();f.setPadding(dp(18),dp(10),dp(18),dp(10));
        label(f,"Vel Del → Kopier lenkje i Spotify. Lim inn lenkja og skriv det du vil sjå på knappen.",14).setTextColor(muted);
        EditText url=trackField(f,"LENKJE TIL LÅT",Tracks.url(deck,n),512);
        EditText title=trackField(f,"TITTEL",Tracks.title(deck,n),64);
        EditText artist=trackField(f,"ARTIST",Tracks.artist(deck,n),48);
        EditText key=trackField(f,"KORTNAMN",deck.shortName(50+n),8);
        ScrollView scroll=new ScrollView(this);scroll.addView(f);
        android.app.AlertDialog d=new android.app.AlertDialog.Builder(this).setTitle("Spotify  /  "+(n+1)).setView(scroll)
         .setNegativeButton("Avbryt",null).setNeutralButton("Standard",null).setPositiveButton("Lagra",null).create();
        d.show();
        d.getButton(-3).setOnClickListener(v->{
            url.setText("https://open.spotify.com/track/"+Tracks.ids[n]);title.setText(Deck.names[50+n]);
            artist.setText(Tracks.artists[n]);key.setText(Deck.shortNames[50+n]);
        });
        d.getButton(-1).setOnClickListener(v->{
            String id=Tracks.id(url.getText().toString());
            if(id==null){url.setError("Bruk ei Spotify-lenkje til éin låt");return;}
            for(EditText e:new EditText[]{title,artist,key})if(e.getText().toString().trim().isEmpty()){e.setError("Fyll ut feltet");return;}
            Tracks.edit(deck,n,id,title.getText().toString().trim(),artist.getText().toString().trim(),key.getText().toString().trim());
            d.dismiss();drawPads();
        });
    }
    void drawPads(){
        shown=deck.stamp();
        int current=deck.profile();
        if(profileHint!=null&&!editMode)profileHint.setText(new String[]{
          "Høgre hjul · vri for å byta låt. Vel Låtar for favorittar.","Venstre småhjul dimmar utan å slå av Auto GG.",
          "Trykk på skjermen du vil bruka.",
          "Demp musikken under instruksjon. Trykk igjen for normal lyd.",
          "Demp musikken under instruksjon. Trykk igjen for normal lyd.",
          "Opne PURE ERG · gir krev virtuelle gir.",
          "ATT → "+Deck.titles[deck.lastTraining()]+"   ·   Musikk → spelar"}[current]);
        profiles.removeAllViews();keysBox.removeAllViews();
        LinearLayout first=row(profiles),second=row(profiles);
        for(int n:new int[]{0,1,2,6,3,4,5}){
            int j=n;
            Button b=mini(n<=2?first:second,Deck.titles[n],v->mode(j));
            b.setPadding(dp(2),0,dp(2),0);b.setSingleLine();b.setAutoSizeTextTypeUniformWithConfiguration(10,14,1,android.util.TypedValue.COMPLEX_UNIT_SP);
            boolean selected=current==n;
            int inkColor=n==6?mint:orange;
            b.setBackground(bg(selected?inkColor:0xff142236,selected?inkColor:line,11));
            b.setTextColor(selected?ink:n==6?mint:0xffdae5f5);b.setSelected(selected);
        }
        LinearLayout header=row(keysBox);
        TextView title=cap(header,"AJAZZ   /   "+Deck.titles[current].toUpperCase(Locale.ROOT));weight(title,1);
        Button config=button(header,"Liste",v->editor());config.setTextSize(12);config.setTextColor(muted);config.setBackgroundColor(0x00000000);
        editToggle=button(header,editMode?"Ferdig":"Tilpass panel",v->{editMode=!editMode;modeText();});editToggle.setTextSize(13);editToggle.setTextColor(editMode?ink:mint);editToggle.setBackground(bg(editMode?mint:0xff142236,editMode?mint:line,11));
        face=new Face(this);keysBox.addView(face,new LinearLayout.LayoutParams(-1,-2));
        if(current==6)songList();
    }
    void modeText(){
        editToggle.setText(editMode?"Ferdig":"Tilpass panel");
        editToggle.setTextColor(editMode?ink:mint);editToggle.setBackground(bg(editMode?mint:0xff142236,editMode?mint:line,11));
        profileHint.setText(editMode?"Vel ein knapp på biletet for å endra han.":"Musikk   ·   Lys   ·   WOD");
        drawPads();
    }
    void changed(){deck.changed();drawPads();profileHint.setText("Lagra · vel neste knapp eller Ferdig.");}
    android.app.AlertDialog sheet(String title,LinearLayout form){
        if(form.getParent()!=null)((ViewGroup)form.getParent()).removeView(form);
        ScrollView sc=new ScrollView(this);sc.addView(form);form.setPadding(dp(16),dp(8),dp(16),dp(12));
        android.app.AlertDialog d=new android.app.AlertDialog.Builder(this).setTitle(title).setView(sc).setPositiveButton("Ferdig",null).create();d.show();return d;
    }
    void usbSetup(){scan();sheet("AJAZZ  /  USB",usbBox);}
    Spinner spinner(LinearLayout b,String[] items,int index){
        Spinner s=new Spinner(this);s.setAdapter(new ArrayAdapter<String>(this,android.R.layout.simple_spinner_dropdown_item,items));
        s.setSelection(index);b.addView(s,new LinearLayout.LayoutParams(-1,dp(50)));return s;
    }
    interface Change{void apply(int n);}
    void slider(LinearLayout b,String title,int min,int max,int value,Change change){
        TextView name=label(b,title+"   "+value,15);
        SeekBar bar=new SeekBar(this);bar.setMax(max-min);bar.setProgress(value-min);b.addView(bar,new LinearLayout.LayoutParams(-1,dp(44)));
        bar.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener(){
          public void onStartTrackingTouch(SeekBar s){}
          public void onStopTrackingTouch(SeekBar s){}
          public void onProgressChanged(SeekBar s,int v,boolean user){if(user){name.setText(title+"   "+(v+min));change.apply(v+min);}}
        });
    }
    void editor(){
        LinearLayout form=column();
        cap(form,"KNAPPAR  /  TRYKK");android.app.AlertDialog d=sheet(Deck.titles[deck.profile()],form);
        for(int n=0;n<12;n++){
            int i=n;button(form,Deck.slots[i]+"    ·    "+deck.title(i),v->{d.dismiss();edit(i);});
        }
        label(form,"Stort hjul styrer volum. Venstre småhjul dimmar lyset. Høgre småhjul byter låt.",14);
        button(form,"Nullstill denne profilen",v->new android.app.AlertDialog.Builder(this).setMessage("Erstatta eigne val i denne profilen?").setPositiveButton("Nullstill",(x,k)->{deck.reset();changed();d.dismiss();}).setNegativeButton("Avbryt",null).show());
    }
    void pickAction(Change change){
        String[] groups={"GarasjeGym","Sett og tid","Musikk og volum","Hue · rommet Garasje","Deaktiver knapp","Romaskin og sykkel","Spotify · låtar"};
        int[][] list={{57,1,2,3,4,33,34,35,36,38,39},{5,6,30,31,7,8,9,10,26,27},{28,11,12,13,14,16,15},{17,18,19,20,21,22,23,24,25,29},{0},{43,44,45,46,47,48,49},{50,51,52,53,54,56,55}};
        new android.app.AlertDialog.Builder(this).setTitle("Vel funksjon").setItems(groups,(dialog,n)->{
            if(n==4){change.apply(0);return;}
            String[] labels=new String[list[n].length];
            for(int k=0;k<labels.length;k++)labels[k]=deck.actionName(list[n][k]);
            new android.app.AlertDialog.Builder(this).setTitle(groups[n]).setItems(labels,(d,j)->change.apply(list[n][j])).show();
        }).show();
    }
    void edit(int i){
        if(i>=6&&i<=8){
            LinearLayout box=column();
            android.app.AlertDialog modeDialog=sheet(Deck.titles[i-6],box);
            label(box,"Opnar alltid "+Deck.titles[i-6]+". Vel Tilpass panel og trykk på ein av dei seks skjermane for å endra innhaldet.",15);
            button(box,"Vis "+Deck.titles[i-6],v->{modeDialog.dismiss();mode(i-6);});
            button(box,"Knyt til fysisk trykk",v->learnSlot(i,false));return;
        }
        LinearLayout f=column();int[] a={deck.action(i),deck.tint(i)};String[] sym={deck.symbol(i)};
        int original=deck.profile();
        String[] app={deck.app(i)};
        android.app.AlertDialog d=sheet("Rediger   /   "+Deck.slots[i],f);d.getButton(-1).setText("Avbryt");
        ImageView preview=new ImageView(this);f.addView(preview,new LinearLayout.LayoutParams(-1,dp(84)));

        EditText name=new EditText(this);name.setSingleLine();name.setHint("Kortnamn på AJAZZ · maks 8 teikn");name.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(8)});name.setText(deck.p.getString(deck.k(i)+"n",""));f.addView(name);
        Runnable paint=()->{
            String t=name.getText().toString().trim();
            preview.setImageBitmap(Icons.render(this,sym[0],Deck.colors[a[1]],t.isEmpty()?deck.shortName(a[0]):t,160,0));
        };
        name.addTextChangedListener(new android.text.TextWatcher(){
            public void afterTextChanged(android.text.Editable e){paint.run();}
            public void beforeTextChanged(CharSequence s,int st,int c,int a){}
            public void onTextChanged(CharSequence s,int st,int b,int c){}
        });paint.run();
        if(i>=9)label(f,i==9?"Vri · volum i alle modusar":i==10?"Vri · lysstyrke i alle modusar":"Vri · førre eller neste låt i alle modusar",15);
        Button actionButton=button(f,"Trykk    ·    "+deck.actionName(a[0]),v->pickAction(n->{
            a[0]=n;app[0]="";sym[0]=Deck.symbols[n];name.setText("");((Button)v).setText("Trykk    ·    "+deck.actionName(n));paint.run();
        }));
        button(f,"Vel app og ikon frå eininga",v->pickApp((component,label)->{
            String pkg=component.getPackageName();
            boolean gym=pkg.equals("no.garasjegym.leitstand")&&component.getClassName().endsWith(".GymIcon");
            a[0]=gym?4:37;app[0]=component.flattenToString();sym[0]="app:"+app[0];
            name.setText(gym?"GG":label);actionButton.setText("Trykk    ·    "+label);paint.run();
        }));
        if(i<6){
            cap(f,"FARGE");LinearLayout colors=row(f);
            for(int n=0;n<6;n++){int j=n;Button b=mini(colors,"",v->{a[1]=j;paint.run();});b.setContentDescription(new String[]{"Oransje","Mint","Blå","Lilla","Rosa","Kvit"}[n]);b.setBackground(bg(Deck.colors[n],line,12));}
            cap(f,"IKON  /  AJAZZ");
            for(int y=0;y<(Icons.choices.length+4)/5;y++){
                LinearLayout r=row(f);
                for(int j=0;j<5;j++){
                    if(5*y+j>=Icons.choices.length)break;String icon=Icons.choices[5*y+j];ImageView iv=new ImageView(this);iv.setContentDescription(icon);
                    iv.setImageBitmap(Icons.render(this,icon,0xffdae6f5,"",96,0));iv.setBackground(bg(card,line,9));iv.setPadding(dp(3),dp(3),dp(3),dp(3));
                    LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,dp(50),1);lp.setMargins(3,3,3,3);r.addView(iv,lp);
                    iv.setOnClickListener(v->{sym[0]=icon;paint.run();});
                }
            }
        }else label(f,"Denne knappen har ingen eigen skjerm.",14);
        if(i>=6)button(f,"Knyt til fysisk trykk",v->learnSlot(i,false));
        if(i>=9)button(f,"Knyt til fysisk rotasjon",v->learnSlot(i,true));
        accent(button(f,i>=9?"Lagra hjul":"Lagra knapp",v->{if(deck.profile()!=original){Toast.makeText(this,"Modus endra · vel knappen på nytt",0).show();d.dismiss();return;}
            deck.p.edit().putString(deck.k(i)+"app",app[0]).apply();deck.set(i,a[0],a[1],sym[0],name.getText().toString());changed();d.dismiss();}));
    }
    interface AppChoice{void select(ComponentName c,String name);}
    void pickApp(AppChoice pick){
        PackageManager pm=getPackageManager();
        java.util.List<android.content.pm.ResolveInfo> entries=pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER),0);
        java.util.ArrayList<android.content.pm.ResolveInfo> apps=new java.util.ArrayList<>(entries);
        apps.removeIf(r->!r.activityInfo.exported||!r.activityInfo.enabled);
        apps.sort(new android.content.pm.ResolveInfo.DisplayNameComparator(pm));
        ArrayAdapter<android.content.pm.ResolveInfo> adapter=new ArrayAdapter<android.content.pm.ResolveInfo>(this,android.R.layout.simple_list_item_1,apps){
            public View getView(int pos,View reuse,ViewGroup parent){
                TextView t=(TextView)super.getView(pos,reuse,parent);
                android.content.pm.ResolveInfo r=getItem(pos);t.setText(r.loadLabel(pm));
                android.graphics.drawable.Drawable icon=r.loadIcon(pm);
                if(icon!=null)icon.setBounds(0,0,dp(32),dp(32));
                t.setCompoundDrawablePadding(dp(14));t.setCompoundDrawables(icon,null,null,null);return t;
            }
        };
        new android.app.AlertDialog.Builder(this).setTitle("Appar på denne eininga").setAdapter(adapter,(dlg,n)->{
            android.content.pm.ResolveInfo r=apps.get(n);
            pick.select(new ComponentName(r.activityInfo.packageName,r.activityInfo.name),r.loadLabel(pm).toString());
        }).setNegativeButton("Avbryt",null).show();
    }
    void press(int slot){
        int a=deck.action(slot);
        if(a!=37){perform(a);return;}
        try{
            ComponentName c=ComponentName.unflattenFromString(deck.app(slot));
            if(c==null)throw new ActivityNotFoundException();
            if(c.getPackageName().equals("com.spotify.music")){musicMenu();return;}
            if(c.getPackageName().equals(getPackageName())){home();return;}
            startActivity(Intent.makeMainActivity(c).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        }catch(RuntimeException e){hint("Appen er utilgjengeleg. Vel app på nytt.");}
    }
    void wheelSetup(){
        DockService dock=DockService.live;
        if(dock==null){Toast.makeText(this,"Start AJAZZ via USB først",0).show();return;}
        WheelSetup w=new WheelSetup();
        android.app.AlertDialog dlg=new android.app.AlertDialog.Builder(this).setTitle("Still inn hjula").setMessage(w.prompt()).setNegativeButton("Avbryt",null).show();
        dock.learnUntil=0;dock.bindSlot=-1;dock.setup=w;
        w.update=()->{
            dlg.setMessage(w.prompt());
            if(w.done()){dlg.dismiss();Toast.makeText(this,w.prompt(),Toast.LENGTH_LONG).show();}
        };
        dlg.setOnDismissListener(x->{if(dock.setup==w)dock.setup=null;w.update=null;});
        total.postDelayed(()->{if(dlg.isShowing())dlg.dismiss();},90000);
    }
    void learnSlot(int slot,boolean turn){
        DockService dock=DockService.live;
        if(dock==null){Toast.makeText(this,"Start AJAZZ via USB først",0).show();return;}
        android.app.AlertDialog dlg=new android.app.AlertDialog.Builder(this).setTitle(Deck.slots[slot]).setMessage(turn?"Vri det tilsvarande hjulet eitt hakk mot høgre.":"Trykk éin gong på den tilsvarande fysiske knappen.").setNegativeButton("Avbryt",null).show();
        dock.learnUntil=0;
        dock.bindSlot=slot;dock.bindTurn=turn;
        dock.bound=()->{dlg.dismiss();Toast.makeText(this,"Fysisk plassering lagra for alle profilar",0).show();};
        dlg.setOnDismissListener(x->{dock.bindSlot=-1;dock.bound=null;});
        total.postDelayed(()->{if(dlg.isShowing())dlg.dismiss();},15000);
    }
    void soundSettings(){
        LinearLayout f=column();
        button(f,"Musikk i Control",v->musicMenu());
        LinearLayout r=row(f);mini(r,"Volum −",v->perform(14));mini(r,"Volum +",v->perform(16));
        slider(f,"Volumsteg",1,3,Sound.step,n->{Sound.step=n;put("step",n);});
        slider(f,"Demp · maks volum i %",0,50,Sound.duck,n->{Sound.duck=n;put("duck",n);});
        CheckBox direct=new CheckBox(this);direct.setText("Set nivå direkte");direct.setChecked(Sound.direct);f.addView(direct);
        direct.setOnCheckedChangeListener((v,on)->{Sound.direct=on;deck.p.edit().putBoolean("direct",on).apply();});
        label(f,"Eitt steg brukar Android si volumjustering. Fleire steg set nivået direkte. Musikk går til den aktive mediespelaren.",14);
        sheet("Lyd og musikk",f);
    }
    void trainSettings(){
        LinearLayout f=column();
        slider(f,"Kvile i sekund",15,600,session.seconds,n->{session.seconds=n;put("rest",n);});
        for(String key:new String[]{"autoRest","beep","restLight"}){
            CheckBox b=new CheckBox(this);b.setText(key.equals("autoRest")?"Start kvile etter kvart sett":key.equals("beep")?"Lyd når kvila er over":"Hue · kvilelys og arbeidslys");
            b.setChecked(deck.p.getBoolean(key,!key.equals("restLight")));f.addView(b);
            b.setOnCheckedChangeListener((v,on)->deck.p.edit().putBoolean(key,on).apply());
        }
        label(f,"Sett og reps er lokale teljarar. Kvilelys byter til manuell Hue. Lyd og lys krev at appen er open.",14);
        for(int[] ids:new int[][]{{6,31},{7,8},{26,27}}){
            LinearLayout r=row(f);for(int n:ids)mini(r,Deck.names[n],v->perform(n));
        }
        button(f,"Nullstill lokal trening",v->new android.app.AlertDialog.Builder(this).setMessage("Nullstilla teljarar og klokker?").setPositiveButton("Ja",(d,i)->{session.reset();saveCounts();}).setNegativeButton("Avbryt",null).show());
        sheet("Sett og kvile",f);
    }
    void saveCounts(){deck.p.edit().putInt("sets",session.sets).putInt("reps",session.reps).apply();}
    void rest(boolean on){
        if(on)session.rest(SystemClock.elapsedRealtime());else session.end=0;
        if(!hue.auto&&deck.p.getBoolean("restLight",false))hue.manual(on?3:2);
    }
    String time(long seconds){return String.format(Locale.ROOT,"%02d:%02d",seconds/60,seconds%60);}
    void trainingTick(){
        long now=SystemClock.elapsedRealtime();
        if(session.finished(now)){
            rest(false);hint("Kvila er over");
            if(deck.p.getBoolean("beep",true))try{
                ToneGenerator tone=new ToneGenerator(STREAM_MUSIC,45);tone.startTone(ToneGenerator.TONE_PROP_BEEP,220);
                clock.postDelayed(tone::release,400);
            }catch(RuntimeException ignored){}
        }
        showText(counts,session.sets+" sett  ·  "+session.reps+" reps");
        String value=session.end>0?time(session.left(now)):time(session.watch(now)/1000);
        if(!value.contentEquals(clock.getText()))clock.setText(value);
        clock.setTextColor(session.end>0?mint:orange);
        showText(restButton,session.end>0?"Stopp":"Kvile "+session.seconds+" s");
    }
    Button restButton;
    Rower pm;
    @Override public void onRequestPermissionsResult(int request,String[] names,int[] results){
        super.onRequestPermissionsResult(request,names,results);
        if(request==515&&pm!=null)pm.authorized();
    }
    void bike(){
        if(getPackageManager().getLaunchIntentForPackage(Deck.BIKE)!=null){
            Intent bike=getPackageManager().getLaunchIntentForPackage(Deck.BIKE);
            if(bike!=null)try{if(Deck.linked(this))mode(5);startActivity(bike.addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT));return;}catch(RuntimeException ignored){}
        }
        Intent dev=getPackageManager().getLaunchIntentForPackage("studio.tinywerk.pureerg");
        if(dev!=null)try{startActivity(dev.addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT));return;}catch(RuntimeException ignored){}
        String key="bikeComponent";
        ComponentName c=ComponentName.unflattenFromString(deck.p.getString(key,""));
        if(c!=null){try{startActivity(Intent.makeMainActivity(c).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));return;}catch(RuntimeException e){deck.p.edit().remove(key).apply();}}
        new android.app.AlertDialog.Builder(this).setTitle("Kople til PURE ERG").setMessage("Vel den installerte PURE ERG-appen for å opna han direkte neste gong.").setNegativeButton("Avbryt",null).setPositiveButton("Vel app",(d,i)->pickApp((app,name)->{if(!app.getPackageName().equals(getPackageName())){deck.p.edit().putString(key,app.flattenToString()).apply();bike();}})).show();
    }
    LinearLayout startStrip;
    TextView startInfo;
    int gymTicket=-1;
    long gymDeadline;
    static boolean partyBoxName(String name){
        return name!=null&&name.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]","").contains("partybox110");
    }
    boolean partyBoxReady(){
        try{
            if(!audio.isBluetoothA2dpOn())return false;
            int outputs=0;boolean found=false;
            for(AudioDeviceInfo d:audio.getDevices(AudioManager.GET_DEVICES_OUTPUTS)){
                if(d.getType()!=AudioDeviceInfo.TYPE_BLUETOOTH_A2DP)continue;
                outputs++;found|=partyBoxName(String.valueOf(d.getProductName()));
            }
            return found&&outputs==1;
        }catch(RuntimeException ignored){return false;}
    }
    void cancelGym(){
        if(gymTicket==songTicket)songTicket++;
        gymTicket=-1;total.removeCallbacks(waitParty);
        if(startStrip!=null)startStrip.setVisibility(View.GONE);
    }
    final Runnable waitParty=new Runnable(){
        public void run(){
            if(!visible||gymTicket!=songTicket||stack.getDisplayedChild()!=1){cancelGym();return;}
            if(partyBoxReady()){resumeGym(false);return;}
            if(SystemClock.elapsedRealtime()>=gymDeadline){cancelGym();musicNotice("Ingen PartyBox 110 funnen. Vel Musikk for å starta sjølv.");return;}
            total.postDelayed(this,900);
        }
    };
    void resumeGym(boolean manual){
        cancelGym();
        if(!preparePlayer()){musicNotice("Opne Musikk og kople til Spotify");return;}
        int ticket=++songTicket;
        if(!manual)gymTicket=ticket;
        sendSong("resume","Hald fram med Spotify",ticket,0);
    }
    void startGym(){
        if(!visible)return;
        openGG();
        if(!"idle".equals(timerPhase)){hint("Økta er allereie open");return;}
        if(gymTicket==songTicket)return;
        if(gate.signingIn){musicNotice("Fullfør Spotify-innlogginga først");return;}
        cancelGym();
        mode(2);
        hue.prepareGym(SystemClock.elapsedRealtime());
        gymTicket=++songTicket;
        gymDeadline=SystemClock.elapsedRealtime()+60000;
        startInfo.setText("Slå på JBL PartyBox 110. Ventar i 60 s …");
        startStrip.setVisibility(View.VISIBLE);
        total.post(waitParty);
    }
    void perform(int a){
        if(!visible)return;
        long now=SystemClock.elapsedRealtime();
        if(a==57){startGym();return;}
        if(a==43){if(pm==null)pm=new Rower(this);pm.show();return;}
        if(a==44){bike();return;}
        if(a>=45&&a<=49){hint("Opne PURE ERG og bruk AJAZZ under sykling");return;}
        if(Tracks.song(a)){Tracks.open(this,a-50);return;}
        if((a>=40&&a<=42)||a==55||a==56){mode(deck.destination(a));return;}
        if(a>=33&&a<=39&&a!=37){openGG();shortcut(a,++navTicket,0);return;}
        if(a>=11&&a<=13&&!androidPlayer()){
            if(!preparePlayer()){musicNotice("Fann ikkje Spotify-koplinga");return;}
            if(web==null){openGG();stack.setDisplayedChild(0);}
            sendSong(new String[]{"previous","toggle","next"}[a-11],Deck.names[a],++songTicket,0);return;
        }
        if(a>=11&&a<=16){testSound(a-10);return;}
        if(a==5&&web!=null&&stack.getDisplayedChild()==1){command(5);return;}
        if(a>=1&&a<=3){
            if(web==null){openGG();hint("Vel økt og opne treningsklokka");return;}
            if(stack.getDisplayedChild()!=1){openGG();web.postDelayed(()->{if(visible&&stack.getDisplayedChild()==1)command(a);},160);return;}
            command(a);return;
        }
        if(a>=17&&a<=21)hue.manual(a-17);
        else switch(a){
            case 0:return;
            case 4:openGG();return;
            case 5:session.sets++;if(deck.p.getBoolean("autoRest",true))rest(true);break;
            case 6:session.sets=Math.max(0,session.sets-1);break;
            case 7:rest(true);break;
            case 8:rest(false);break;
            case 9:case 10:session.adjust(a==9?15:-15);put("rest",session.seconds);hint("Neste kvile · "+session.seconds+" s");return;
            case 22:hue.mode(!hue.auto);break;
            case 23:case 24:hue.dim(a==23?-5:5);break;
            case 25:case 32:hue.manual(hue.scene+(a==25?1:-1));break;
            case 26:session.toggle(now);break;
            case 27:session.start=-1;session.elapsed=0;break;
            case 28:musicMenu();return;
            case 29:hue.off();break;
            case 30:session.reps++;break;
            case 31:session.reps=Math.max(0,session.reps-1);break;
        }
        if(a==5||a==6||a==30||a==31){saveCounts();hint(session.sets+" sett · "+session.reps+" reps");}
        else if(a==26||a==27)hint("Stoppeklokke · "+time(session.watch(now)/1000));
        else if(a==7||a==8)hint(a==7?"Kvile · "+session.seconds+" s":"Kvile stoppa");
        else hint(hue.info);
    }
    static MainActivity front;
    Hue hue;
    ViewFlipper stack;
    TextView hueInfo,hueDialogStatus,webStatus;
    WebView web;
    int defaultTextZoom=100;
    void applyWebType(){
        if(web==null)return;
        web.getSettings().setTextZoom(deck.p.getBoolean("systemText",false)?defaultTextZoom:100);
    }
    void toolbarText(TextView t){
        t.setMaxLines(1);
        t.setHorizontallyScrolling(false);
        t.setIncludeFontPadding(false);
        t.setAutoSizeTextTypeUniformWithConfiguration(10,13,1,android.util.TypedValue.COMPLEX_UNIT_DIP);
    }
    LinearLayout gymBar; Button jumpGG; TextView quickAuto;
    void setGymBar(boolean show){
        deck.p.edit().putBoolean("gymBar",show).apply();
        if(gymBar!=null)gymBar.setVisibility(show?View.VISIBLE:View.GONE);
    }
    TextView barLink(String text,View.OnClickListener listener){
        TextView t=label(gymBar,text,13);
        t.setGravity(android.view.Gravity.CENTER);t.setTextColor(orange);
        t.setTypeface(Typeface.DEFAULT_BOLD);t.setPadding(dp(5),0,dp(5),0);
        toolbarText(t);t.setMinimumWidth(dp(42));t.setOnClickListener(listener);
        t.setBackground(new android.graphics.drawable.RippleDrawable(android.content.res.ColorStateList.valueOf(0x33ffac44),null,null));
        t.setLayoutParams(new LinearLayout.LayoutParams(0,-1,text.equals("Lys") ? 0.76f : text.contains("Heim") ? 1f : 1.17f));return t;
    }
    void fitHome(WebView w,String url){
        if(!url.startsWith(URL))return;
        String css="html body .gg-formwerk-home .gg-edel-front .gg-daily-strip.gg-reference-daily[data-gg-kachel-daily]{grid-template-columns:60px minmax(0,1fr)!important;gap:8px!important}"
        +"html body .gg-reference-daily .gg-reference-date{box-sizing:border-box!important;width:100%!important;max-width:none!important;padding:4px 1px!important}"
        +"html body .gg-reference-daily .gg-reference-date *{white-space:nowrap!important;word-break:normal!important;overflow-wrap:normal!important;letter-spacing:0!important;max-width:none!important}"
        +"html body .gg-reference-daily .gg-reference-date span{font-size:9px!important;line-height:1.35!important}"
        +"html body .gg-reference-daily .gg-reference-date b{font-size:25px!important;line-height:1.12!important}";
        try(java.io.InputStream stream=getAssets().open("card.css");java.util.Scanner input=new java.util.Scanner(stream,"UTF-8")){
            css+="\n"+input.useDelimiter("\\A").next();
        }catch(java.io.IOException ignored){}
        w.evaluateJavascript("(()=>{if(!location.href.startsWith('"+URL+"')||!document.head||document.getElementById('control-fit'))return;const el=document.createElement('style');el.id='control-fit';el.textContent="+org.json.JSONObject.quote(css)+";document.head.appendChild(el);const tag=()=>{document.querySelectorAll('.gg-wod-footer .gg-watch-send button,.gg-wod-footer .gg-wod-register').forEach(b=>{let n=b.textContent.trim();if(n&&b.getAttribute('aria-label')!==n){b.setAttribute('aria-label',n);b.title=n}})};tag();new MutationObserver(m=>{if(m.some(x=>x.target===document.body||x.target.parentElement?.closest('.gg-wod-screen')||x.target.matches?.('.gg-wod-screen')))tag()}).observe(document.body,{childList:true,subtree:true,characterData:true})})()",null);
    }
    String script="",feedback="";
    long lastPoll,feedbackUntil,lastAction;
    boolean polling;
    void hint(String msg){
        if(stack!=null&&stack.getDisplayedChild()==1&&gymBar!=null)Toast.makeText(this,msg,Toast.LENGTH_SHORT).show();
        feedback=msg;feedbackUntil=SystemClock.elapsedRealtime()+2200;
        DockService.detail=msg;
    }
    void sceneEditor(int n){
        LinearLayout f=column();cap(f,"FARGE");
        Spinner tones=spinner(f,Hue.tones,hue.tone(n));int[] level={hue.level(n)};
        slider(f,"Lysstyrke i %",5,100,level[0],v->level[0]=v);
        android.app.AlertDialog d=sheet(Hue.labels[n],f);d.getButton(-1).setText("Avbryt");
        button(f,"Lagra scene",v->{
            hue.prefs.edit().putInt("tone"+n,tones.getSelectedItemPosition()).putInt("level"+n,level[0]).apply();
            d.dismiss();Toast.makeText(this,"Lagra · trykk på scenen for å testa",0).show();
        });
    }
    TextView motionStatus;
    void sensorSettings(LinearLayout form){
        cap(form,"RØRSLESENSOR");
        motionStatus=label(form,hue.sensorName(),14);motionStatus.setTextColor(mint);
        Button choose=button(form,"Finn rørslesensor",null);
        CheckBox follow=new CheckBox(this);
        follow.setText("Velkomstlys og lysvakt under Auto GG");
        follow.setTextColor(0xffedf3fa);follow.setTextSize(14);
        follow.setEnabled(!hue.sensor().isEmpty());follow.setChecked(hue.followsMotion());
        follow.setOnCheckedChangeListener((v,on)->hue.enableMotion(on));
        form.addView(follow);
        choose.setOnClickListener(v->{
            if(hue.discovering)return;
            choose.setText("Søkjer på Hue Bridge …");
            choose.postDelayed(()->choose.setText("Finn rørslesensor"),12000);
            hue.discover((items,error)->{
                choose.setText("Finn rørslesensor");
                if(!visible||isFinishing()||!choose.isAttachedToWindow())return;
                if(!error.isEmpty()||items.isEmpty()){
                    Toast.makeText(this,error.isEmpty()?"Ingen rørslesensor. Legg han til i Hue-appen først.":error,Toast.LENGTH_LONG).show();return;
                }
                String[] entries=new String[items.size()];
                for(int i=0;i<items.size();i++)entries[i]=items.get(i).name;
                new android.app.AlertDialog.Builder(this).setTitle("Vel sensoren i garasjen")
                    .setItems(entries,(d,i)->{
                        HueMotion.Sensor selected=items.get(i);
                        follow.setChecked(false);
                        hue.selectMotion(selected.id,selected.name);
                        follow.setEnabled(true);follow.setChecked(true);
                    }).setNegativeButton("Avbryt",null).show();
            });
        });
        label(form,"Når GG Heim er synleg, tenner rørsle grunnlyset i mørk garasje. Under ei Auto GG-økt blir lyset tent att om det sløkkjer. Hue styrer sløkking ved fråvær.",13);
    }
    void hueDialog(){
        ScrollView pane=new ScrollView(this);
        LinearLayout form=column();pane.addView(form);form.setPadding(30,12,30,20);
        hueDialogStatus=label(form,hue.info,16);hueDialogStatus.setTextColor(0xffffbb66);
        label(form,"Legg nye lys i rommet Garasje i Hue-appen. Alle lysa i rommet blir styrte samla.",14);
        if(!hue.address().isEmpty()) {
            button(form,"Oppdater lys",v->hue.list(hue.address(),false));
        }
        if(!hue.address().isEmpty())sensorSettings(form);
        button(form,"Auto GG · følg økta",v->hue.mode(true));
        button(form,"Stopp Auto GG",v->hue.mode(false));
        CheckBox cue=new CheckBox(this);cue.setText("Gjer klar siste 5 sekund av kvila");
        cue.setChecked(hue.prefs.getBoolean("cue5",true));form.addView(cue);
        cue.setOnCheckedChangeListener((v,on)->hue.prefs.edit().putBoolean("cue5",on).apply());
        label(form,"Ved synleg nedteljing skiftar lyset utan blinking. Pause gir kvilelys. Etter mål går lyset tilbake til grunnlys.",14);
        EditText ip=new EditText(this);ip.setSingleLine(true);ip.setHint("IP-adressa til Hue Bridge");ip.setText(hue.address());
        ip.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_URI);form.addView(ip);
        label(form,"Etter første paring, opna Lys på nytt for å velja sensor. Ved ny paring må du vera på same nett som Hue Bridge. Trykk på knappen på brua før du parar.",14);
        button(form,hue.address().isEmpty()?"Par og finn Garasje":"Par brua på nytt",v->hue.list(ip.getText().toString().trim(),true));
        label(form,"Rørslesensoren følgjer framleis reglane i Hue-appen. Ein fargetest slår på lysa og går over til manuell styring.",14);
        for(int i=0;i<5;i++){int j=i;LinearLayout r=row(form);mini(r,Hue.labels[i],v->hue.manual(j));mini(r,"Tilpass",v->sceneEditor(j));}
        button(form,"Slå av alle lys i Garasje",v->hue.off());
        button(form,"Dim ned",v->hue.dim(-10));button(form,"Dim opp",v->hue.dim(10));
        button(form,"Tilbakestill dimming",v->{hue.prefs.edit().remove("trim").apply();hue.preset();});

        button(form,"Gløym lokal kopling",v->new android.app.AlertDialog.Builder(this).setMessage("Slette koplinga på denne eininga?").setPositiveButton("Slett",(d,i)->hue.forget()).setNegativeButton("Avbryt",null).show());
        android.app.AlertDialog dialog=new android.app.AlertDialog.Builder(this).setTitle("Hue · rommet Garasje").setView(pane).setPositiveButton("Ferdig",null).create();
        dialog.setOnDismissListener(d->{hueDialogStatus=null;motionStatus=null;});dialog.show();
    }
    static final String URL="https://tibraxtimb.github.io/Garasjegym/";
    boolean ggFailed;
    int retries;
    final Runnable retryGG=()->{
        if(visible&&web!=null&&stack.getDisplayedChild()==1&&ggFailed&&retries<3){
            retries++;ggFailed=false;web.loadUrl(URL);
        }
    };
    android.app.AlertDialog mixer;
    TextView playerInfo;
    Button playerToggle,connectBtn;
    LinearLayout players;
    boolean androidPlayer(){return deck.p.getBoolean("androidPlayer",false);}
    void fromMenu(int action,String when){
        web.postDelayed(()->{
            if(!visible||stack.getDisplayedChild()!=1)return;
            if(!when.equals(timerPhase)){hint("Fasen har endra seg");return;}
            perform(action);
        },180);
    }
    void workoutMenu(){
        final String when=timerPhase;
        LinearLayout f=column();
        android.app.AlertDialog d=sheet("Økt",f);
        boolean live=!"idle".equals(timerPhase);
        if(live){
            if(!"done".equals(timerPhase)){
                if(!"prepare".equals(timerPhase))accent(button(f,"paused".equals(timerPhase)?"Hald fram":"ready".equals(timerPhase)?"Start":"Pause",v->{d.dismiss();fromMenu(1,when);}));
                if("work".equals(timerPhase)){
                    LinearLayout r=row(f);
                    mini(r,"+ Runde",v->{d.dismiss();fromMenu(2,when);});
                    mini(r,"+ Sett",v->{d.dismiss();fromMenu(5,when);});
                }
                button(f,"Vis øvingar",v->{d.dismiss();fromMenu(3,when);});
            }else label(f,"Lagra resultatet på øktsida i GG.",15);
        }else{
            for(int n:new int[]{33,38,39,34,36})button(f,Deck.names[n],v->{d.dismiss();perform(n);});
        }
        LinearLayout r=row(f);
        mini(r,"Musikk",v->{d.dismiss();musicMenu();});
        mini(r,"Lys",v->{d.dismiss();hueDialog();});
    }
    String timerPhase="idle";
    void musicMenu(){
        if(mixer!=null&&mixer.isShowing())return;
        if(web==null){openGG();stack.setDisplayedChild(0);}
        LinearLayout f=column();
        playerInfo=label(f,"Sjekkar Spotify i GG …",15);playerInfo.setTextColor(mint);
        LinearLayout controls=row(f);
        mini(controls,"Førre",v->perform(11));
        playerToggle=mini(controls,"Spel / pause",v->perform(12));accent(playerToggle);
        mini(controls,"Neste",v->perform(13));
        LinearLayout vol=row(f);
        mini(vol,"Volum −",v->perform(14));mini(vol,"Demp / att",v->perform(15));mini(vol,"Volum +",v->perform(16));
        connectBtn=button(f,"Kople til Spotify i GG",v->{
            mixer.dismiss();openGG();web.postDelayed(()->sendSong("connect","Spotify",++songTicket,0),250);
        });connectBtn.setVisibility(View.GONE);
        playerKey="";players=column();f.addView(players);
        CheckBox system=new CheckBox(this);system.setText("Bruk Android for førre, spel og neste");
        system.setChecked(androidPlayer());system.setOnCheckedChangeListener((v,on)->{
            deck.p.edit().putBoolean("androidPlayer",on).apply();readPlayer();
        });f.addView(system);
        cap(f,"FAVORITTAR   /   SPOTIFY I GG");
        for(int i=0;i<5;i++){int j=i;button(f,Tracks.title(deck,j)+"   ·   "+Tracks.artist(deck,j),v->Tracks.open(this,j));}
        mixer=sheet("Musikk",f);
        mixer.setOnDismissListener(x->{total.removeCallbacks(playerTick);mixer=null;});
        playerTick.run();
    }
    final Runnable playerTick=new Runnable(){
        public void run(){
            if(mixer==null||!mixer.isShowing())return;
            if(visible)readPlayer();
            total.postDelayed(this,1500);
        }
    };
    boolean preparePlayer(){
        if(!musicScript.isEmpty())return true;
        try(java.io.InputStream in=getAssets().open("music.js");java.util.Scanner sc=new java.util.Scanner(in,"UTF-8")){
            musicScript=sc.useDelimiter("\\A").next();return true;
        }catch(Exception e){return false;}
    }
    String playerKey="";
    void readPlayer(){
        if(mixer==null||web==null)return;
        android.app.AlertDialog current=mixer;
        if(!preparePlayer()||ggFailed||gate.signingIn||web.getUrl()==null||!web.getUrl().startsWith(URL)){
            playerInfo.setText(ggFailed?"GG er utan nett":gate.signingIn?"Fullfør innlogginga i GG":"Vent på GG …");return;
        }
        web.evaluateJavascript(musicScript+"('state')",value->{
            if(current!=mixer||!visible)return;
            try{
                org.json.JSONObject s=new org.json.JSONObject(value);
                boolean linked=s.optBoolean("linked"),playing=s.optBoolean("playing"),busy=s.optBoolean("busy");
                String title=s.optString("title",""),error=s.optString("error","");
                org.json.JSONArray names=s.getJSONArray("names");int idx=s.getInt("selected");
                String dest=idx==-2?"Denne eininga":idx<0?"Vel eining":names.optString(idx);
                playerInfo.setText((androidPlayer()?"Android · medietastar\n":"")+
                    (!linked?"Kople til Spotify før økta":busy?"Spotify arbeider …":!error.isEmpty()?error:!s.optBoolean("local")&&idx==-2?"Godkjenning manglar":
                    dest+"   ·   "+(playing?"Spelar":"Klar")+(title.isEmpty()?"":"\n"+title)));
                playerToggle.setText(androidPlayer()?"Spel / pause":playing?"Pause":"Spel");
                connectBtn.setText(linked?"Godkjenn avspeling her":"Kople til Spotify i GG");
                connectBtn.setVisibility(!linked||!s.optBoolean("local")?View.VISIBLE:View.GONE);
                String k=linked+"|"+idx+"|"+names.toString()+"|"+s.optBoolean("local");
                if(playerKey.equals(k))return;
                playerKey=k;players.removeAllViews();
                if(!linked)return;
                if(idx==-2&&names.length()==0){
                    label(players,s.optBoolean("local")?"Denne eininga · automatisk":"Godkjenn Spotify for å spela her.",14).setTextColor(mint);
                    return;
                }
                LinearLayout line=row(players);
                Button target=mini(line,dest+"  ⌄",v->{
                    String[] items=new String[names.length()+1];items[0]="Denne eininga";
                    for(int n=0;n<names.length();n++)items[n+1]=names.optString(n);
                    new android.app.AlertDialog.Builder(this).setTitle("Spel på").setItems(items,(d,n)->{
                        if(!playerKey.equals(k)){musicNotice("Lista er endra. Vel på nytt.");return;}
                        sendSong(n==0?"local":"target"+(n-1),items[n],++songTicket,0);
                    }).show();
                });
                target.setSingleLine();target.setEllipsize(android.text.TextUtils.TruncateAt.END);
                button(line,"Oppdater",v->sendSong("refresh","Einingar",++songTicket,0));
            }catch(Exception e){playerInfo.setText("Opne GG og logg inn først");players.removeAllViews();playerKey="";connectBtn.setVisibility(View.GONE);}
        });
    }
    final SpotifyGate gate=new SpotifyGate();
    String musicScript="";
    int songTicket;
    void musicNotice(String msg){
        hint(msg);
        if(stack.getDisplayedChild()==0)Toast.makeText(this,msg,Toast.LENGTH_SHORT).show();
    }
    void queueSong(String id,String title){
        if(id==null||!id.matches("[a-zA-Z0-9]{22}"))return;
        if(!preparePlayer()){musicNotice("Fann ikkje Spotify-koplinga");return;}
        if(web==null){openGG();stack.setDisplayedChild(0);}
        sendSong(id,title,++songTicket,0);
    }
    void sendSong(String id,String title,int ticket,int tries){
        if(!visible||ticket!=songTicket||web==null)return;
        if(id.equals("resume")&&ticket==gymTicket&&(stack.getDisplayedChild()!=1||!partyBoxReady())){
            cancelGym();musicNotice("JBL-koplinga endra seg. Opne Musikk.");return;
        }
        if(ggFailed||gate.signingIn||tries>=20){if(ticket==gymTicket)cancelGym();musicNotice("Opne GG og kople til Spotify først");return;}
        Runnable retry=()->web.postDelayed(()->sendSong(id,title,ticket,tries+1),300);
        String url=web.getUrl();
        if(url==null||!url.startsWith(URL)){retry.run();return;}
        web.evaluateJavascript(musicScript+"('"+id+"')",r->{
            if(ticket!=songTicket||!visible)return;
            if("\"missing\"".equals(r)||(id.equals("resume")&&("\"busy\"".equals(r)||"\"login\"".equals(r))&&tries<12)){retry.run();return;}
            if(gymTicket==ticket)gymTicket=-1;
            if("\"consent\"".equals(r)){musicNotice("Opne Musikk og trykk Godkjenn avspeling her");return;}
            if("\"remote\"".equals(r)){musicNotice("Vel Denne eininga i Musikk");return;}
            if("\"playing\"".equals(r)){musicNotice("Spotify spelar allereie");return;}
            if("\"workout\"".equals(r)){musicNotice("Kople til Spotify før du opnar treningsklokka");return;}
            if("\"connect\"".equals(r))return;
            if("\"chosen\"".equals(r)){web.postDelayed(this::readPlayer,250);return;}
            if("\"sent\"".equals(r))musicNotice("Sendt til GG · "+title);
            else if("\"device\"".equals(r))musicNotice("Vel Spotify-eining i GG");
            else if("\"busy\"".equals(r))musicNotice("Spotify er oppteken. Prøv igjen.");
            else musicNotice("Kople til Spotify i GG først");
        });
    }
    void openGG(){
        if(web==null){
            LinearLayout wrap=column();wrap.setBackgroundColor(0xff0c1422);
            wrap.setOnApplyWindowInsetsListener((v,i)->{
                v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());
                return i.consumeSystemWindowInsets();
            });
            gymBar=new LinearLayout(this);gymBar.setGravity(android.view.Gravity.CENTER_VERTICAL);
            gymBar.setBackgroundColor(0xff0b1120);wrap.addView(gymBar,new LinearLayout.LayoutParams(-1,dp(40)));
            barLink("‹ Heim",v->home());
            barLink("Musikk",v->musicMenu());
            webStatus=new TextView(this);webStatus.setTextColor(muted);webStatus.setSingleLine(true);webStatus.setMaxLines(1);
            webStatus.setEllipsize(android.text.TextUtils.TruncateAt.END);webStatus.setTextSize(12);
            webStatus.setGravity(android.view.Gravity.CENTER);toolbarText(webStatus);
            gymBar.addView(webStatus,new LinearLayout.LayoutParams(0,-1,1));
            quickAuto=barLink("Auto GG",v->{hue.mode(!hue.auto);refresh();if(hue.lamp.isEmpty())hueDialog();});
            barLink("Lys",v->hueDialog());
            gymBar.setVisibility(deck.p.getBoolean("gymBar",true)?View.VISIBLE:View.GONE);
            startStrip=row(wrap);startStrip.setBackgroundColor(0xff142236);
            startInfo=label(startStrip,"",13);weight(startInfo,1);
            button(startStrip,"Spel her",v->resumeGym(true)).setTextColor(mint);
            button(startStrip,"Avbryt",v->cancelGym());
            startStrip.setVisibility(View.GONE);
            web=new WebView(this);
            web.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_YES);
            webStatus.setOnClickListener(v->{if(ggFailed){retries=0;retryGG.run();}else if(!gate.signingIn)workoutMenu();});webStatus.setContentDescription("Øktmeny");
            CookieManager.getInstance().setAcceptCookie(true);
            WebSettings st=web.getSettings();defaultTextZoom=st.getTextZoom();applyWebType();st.setJavaScriptEnabled(true);st.setDomStorageEnabled(true);
            st.setAllowFileAccess(false);st.setAllowContentAccess(false);st.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
            web.setWebChromeClient(new WebChromeClient(){
                android.app.AlertDialog ask; PermissionRequest active;
                @Override public void onPermissionRequest(PermissionRequest req){
                    String resource=PermissionRequest.RESOURCE_PROTECTED_MEDIA_ID;
                    String origin=req.getOrigin().toString().replaceAll("/$","");
                    boolean trusted="https://tibraxtimb.github.io".equals(origin)||"https://sdk.scdn.co".equals(origin);
                    if(!visible||active!=null||web.getUrl()==null||!web.getUrl().startsWith(URL)||
                        !trusted||
                        !java.util.Arrays.asList(req.getResources()).contains(resource)){req.deny();return;}
                    active=req;
                    ask=new android.app.AlertDialog.Builder(MainActivity.this).setTitle("Spela på denne eininga?")
                      .setMessage("Tillat at "+origin+" brukar medie-ID for å spela verna innhald på denne eininga.")
                      .setPositiveButton("Tillat",(d,n)->{if(active==req){active=null;
                        if(visible&&web.getUrl()!=null&&web.getUrl().startsWith(URL))req.grant(new String[]{resource});else req.deny();}})
                      .setNegativeButton("Avbryt",null).show();
                    ask.setOnDismissListener(d->{if(active==req){active=null;req.deny();}});
                }
                @Override public void onPermissionRequestCanceled(PermissionRequest req){
                    if(active==req){active=null;if(ask!=null)ask.dismiss();}
                }
            });
            web.setWebViewClient(new WebViewClient(){
                @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){
                    if(!r.isForMainFrame())return false;
                    if(gate.allow(w.getUrl(),r.getUrl()))return false;
                    String track=Tracks.id(r.getUrl().toString());
                    if(track!=null&&w.getUrl()!=null&&w.getUrl().startsWith(URL)){queueSong(track,"Spotify");return true;}
                    hint("Ekstern navigasjon er sperra");return true;
                }
                @Override public void onReceivedError(WebView w,WebResourceRequest req,WebResourceError err){
                    if(req.isForMainFrame()&&URL.equals(req.getUrl().toString())){
                        ggFailed=true;gymBar.setVisibility(View.VISIBLE);w.removeCallbacks(retryGG);
                        if(retries<3)w.postDelayed(retryGG,2500L*(1<<retries));
                    }
                }
                @Override public void onPageFinished(WebView w,String url){if(!ggFailed)fitHome(w,url);}
                @Override public void onPageCommitVisible(WebView w,String url){
                    if(!ggFailed&&url.startsWith(URL)){fitHome(w,url);gymBar.setVisibility(deck.p.getBoolean("gymBar",true)?View.VISIBLE:View.GONE);retries=0;CookieManager.getInstance().flush();}
                }
            });
            wrap.addView(web,new LinearLayout.LayoutParams(-1,0,1));stack.addView(wrap);web.loadUrl(URL);
        }else if(ggFailed||(!gate.signingIn&&web.getUrl()!=null&&!web.getUrl().startsWith(URL))){
            web.removeCallbacks(retryGG);ggFailed=false;retries=0;web.loadUrl(URL);
        }
        stack.setDisplayedChild(1);stack.getChildAt(1).requestApplyInsets();
    }
    @Override public void onBackPressed(){
        cancelGym();
        if(stack.getDisplayedChild()==1&&gate.signingIn){gate.signingIn=false;web.loadUrl(URL);return;}
        if(stack.getDisplayedChild()==1||pages.getDisplayedChild()==1)home();else moveTaskToBack(true);
    }
    int navTicket;
    void shortcut(int op,int ticket,int tries){
        if(ticket!=navTicket||!visible||stack.getDisplayedChild()!=1||script.isEmpty())return;
        if(tries>=24){hint(op==33?"Ingen Dagens WOD synleg · sjekk Heim":"Ikkje tilgjengeleg · sjekk Heim og innlogging");return;}
        Runnable retry=()->web.postDelayed(()->shortcut(op,ticket,tries+1),250);
        if(!hasWindowFocus()||web.getUrl()==null||!web.getUrl().startsWith(URL)){retry.run();return;}
        web.evaluateJavascript(script+"("+op+","+tries+")",value->{
            if(ticket!=navTicket)return;
            if("\"sent\"".equals(value))hint(Deck.names[op]);
            else if("\"blocked\"".equals(value))hint("Lukk dialog eller avslutt aktiv økt først");
            else retry.run();
        });
    }
    int prevOp=-1;
    void command(int op){
        String u=web.getUrl();
        if(u==null||!u.startsWith(URL)||script.isEmpty()||(op!=0&&!hasWindowFocus())){if(op!=0)hint("GG er ikkje klar");return;}
        if(op==0)polling=true;
        else{
            long now=SystemClock.elapsedRealtime();if(prevOp==op&&now-lastAction<350)return;prevOp=op;lastAction=now;
        }
        web.evaluateJavascript(script+"("+op+")",value->{
            if(op==0)polling=false;
            if(!visible||(stack.getDisplayedChild()!=1&&(op!=0||!hue.auto))||value==null)return;
            String v=value.replace("\"","");
            if(op>0){
                String msg=v.equals("sent")?Deck.names[op]+" · sendt til GG":v.equals("idle")?"Opne treningsklokka":op==2?"Ingen aktiv rundeknapp":op==5?"Ingen aktiv settknapp":"Kontroller klokka eller lukk dialogen";
                hint(msg);
                
                return;
            }
            if(v.matches("prepare|work|rest|soon|paused|ready|done|idle")){
                timerPhase=v;Deck.timerOpen=!"idle".equals(v);hue.observe(v,SystemClock.elapsedRealtime());
            }
        });
    }
}

