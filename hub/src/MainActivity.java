package no.garasjegym.start;
import android.app.Activity;
import android.content.*;
import android.os.Bundle;
import android.view.*;
import android.widget.*;
import android.graphics.Typeface;
public final class MainActivity extends Activity {
    static final int ink=0xff09111d,card=0xff101b2a,line=0xff27384d,muted=0xffa3b5cb,orange=0xffffad52,mint=0xff68debd;
    Rower pm;
    SharedPreferences prefs;
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        prefs=getSharedPreferences("row",MODE_PRIVATE);
        pm=new Rower(this);
        setContentView(hub());
        if(state==null) shortcut(getIntent());
        getWindow().getDecorView().post(this::installShortcuts);
    }
    @Override protected void onNewIntent(Intent intent){
        super.onNewIntent(intent);
        shortcut(intent);
    }
    void shortcut(Intent i){
        String action=i.getAction();
        if("no.garasjegym.start.wod".equals(action))control(true);
        else if("no.garasjegym.start.bike".equals(action))bike();
        else if("no.garasjegym.start.row".equals(action))pm.show();
        else if("no.garasjegym.start.control".equals(action))control(false);
    }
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
    @Override public void onDestroy(){pm.close();super.onDestroy();}
    @Override public void onRequestPermissionsResult(int request,String[] names,int[] results){
        super.onRequestPermissionsResult(request,names,results);
        if(request==515)pm.authorized();
    }
    boolean launch(Intent i){
        try{startActivity(i);return true;}
        catch(ActivityNotFoundException|SecurityException ex){return false;}
    }
    void control(boolean gym){
        String pkg="no.garasjegym.leitstand";
        String prefix="no.garasjegym.probe.";
        // Same action and flags as B26 Entry. Reuse its WebView and USB session.
        Intent direct=new Intent(gym?"gym":"panel").setClassName(pkg,prefix+"MainActivity")
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if(launch(direct))return;
        if(launch(Intent.makeMainActivity(new ComponentName(pkg,prefix+(gym?"GymIcon":"PanelIcon")))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)))return;
        if(gym&&launch(new Intent(Intent.ACTION_VIEW,android.net.Uri.parse("https://tibraxtimb.github.io/Garasjegym/"))))return;
        Toast.makeText(this,"Finn ikkje GG Control. Sjekk at B26 er installert og aktiv.",Toast.LENGTH_LONG).show();
    }
    void bike(){
        for(String name:new String[]{"studio.tinywerk.pureerg.control","studio.tinywerk.pureerg"}){
            Intent i=getPackageManager().getLaunchIntentForPackage(name);
            if(i!=null)try{startActivity(i.addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT));return;}
            catch(ActivityNotFoundException|SecurityException ignored){}
        }
        Toast.makeText(this,"Finn ikkje PURE ERG. Sjekk at appen er installert.",Toast.LENGTH_LONG).show();
    }
    void pin(){
        try{
            android.appwidget.AppWidgetManager m=android.appwidget.AppWidgetManager.getInstance(this);
            if(m.isRequestPinAppWidgetSupported()&&m.requestPinAppWidget(
                new ComponentName(this,GymWidget.class),null,null))return;
        }catch(RuntimeException e){android.util.Log.i("GG Heim","Bruk widgetmenyen");}
        Toast.makeText(this,"Hald inne på startskjermen og vel Widgetar → GG Heim.",Toast.LENGTH_LONG).show();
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
        TextView title=label(top,"GARASJEGYM  49",16);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setLetterSpacing(.08f);
        weight(title,1);
        Button pinButton=button(top,"+ Widget",v->pin());
        pinButton.setTextColor(mint);
        pinButton.setContentDescription("Legg GG Heim på startskjermen som widget");
        if(getResources().getConfiguration().screenWidthDp>=400){
        TextClock clock=new TextClock(this);clock.setTextSize(17);clock.setTextColor(muted);clock.setPadding(dp(12),0,0,0);top.addView(clock);}
        LinearLayout first=hubRow(h),second=hubRow(h);
        tile(first,0,"GarasjeGym","WOD og treningslogg",v->control(true));
        tile(first,1,"Sykling","PURE ERG",v->bike());
        tile(second,2,"Roing","Concept2 PM5",v->pm.show());
        tile(second,3,"Control","Ajazz, lys og musikk",v->control(false));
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
            sub.setVisibility(height>=dp(88)&&r-l>=dp(145)&&getResources().getConfiguration().fontScale<=1.35f?View.VISIBLE:View.GONE);
        });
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
    android.app.AlertDialog sheet(String title,LinearLayout form){
        if(form.getParent()!=null)((ViewGroup)form.getParent()).removeView(form);
        ScrollView sc=new ScrollView(this);sc.addView(form);form.setPadding(dp(16),dp(8),dp(16),dp(12));
        android.app.AlertDialog d=new android.app.AlertDialog.Builder(this).setTitle(title).setView(sc).setPositiveButton("Ferdig",null).create();d.show();return d;
    }
}
