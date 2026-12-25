package no.garasjegym.start;

import android.app.PendingIntent;
import android.appwidget.*;
import android.content.*;
import android.os.*;
import android.provider.Settings;
import android.view.View;
import android.widget.RemoteViews;
import android.util.SizeF;
import java.util.*;

public final class GymWidget extends AppWidgetProvider {
    static final String PREFIX="no.garasjegym.start.";
    static final int FLAGS=PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT;
    static final int[] KEYS={R.id.wod,R.id.bike,R.id.row,R.id.control};
    static final String[] ROUTES={"wod","bike","row","control"};
    static final int[] LABELS={R.id.wod_label,R.id.bike_label,R.id.row_label,R.id.control_label};

    @Override public void onReceive(Context c,Intent i){
        String action=i.getAction();
        if((PREFIX+"toggle").equals(action)||(PREFIX+"reset").equals(action)){
            updateAll(c,action.substring(PREFIX.length()));
        }else super.onReceive(c,i);
    }
    @Override public void onDisabled(Context c){
        c.getSharedPreferences("watch",0).edit().clear().apply();
    }
    @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){updateAll(c,"");}
    @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager m,int id,Bundle opts){updateAll(c,"");}

    static void updateAll(Context c,String command){
        AppWidgetManager m=AppWidgetManager.getInstance(c);
        int[] ids=m.getAppWidgetIds(new ComponentName(c,GymWidget.class));
        SharedPreferences p=c.getSharedPreferences("watch",0);
        long now=SystemClock.elapsedRealtime();
        int boot=Settings.Global.getInt(c.getContentResolver(),Settings.Global.BOOT_COUNT,-1);
        RestWatch w=new RestWatch(p.getLong("saved",0),p.getLong("since",-1));
        if(w.since>now||boot!=p.getInt("boot",boot))w.since=-1;
        w.change(command,now);
        p.edit().putLong("since",w.since).putLong("saved",w.saved).putInt("boot",boot).apply();
        for(int id:ids){
            RemoteViews v;
            if(Build.VERSION.SDK_INT>=31){
                Map<SizeF,RemoteViews> layouts=new LinkedHashMap<>();
                for(int h:new int[]{36,60,96,160})
                    layouts.put(new SizeF(160,h),layout(c,h,w,now));
                v=new RemoteViews(layouts);
            }else{
                Bundle opts=m.getAppWidgetOptions(id);
                v=new RemoteViews(layout(c,opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT,110),w,now),
                        layout(c,opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT,110),w,now));
            }
            m.updateAppWidget(id,v);
        }
    }
    static RemoteViews layout(Context c,int h,RestWatch w,long now){
        RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.gg_panel);
        v.setViewVisibility(R.id.brand,h>=160?View.VISIBLE:View.GONE);
        v.setViewVisibility(R.id.timer,h>=96?View.VISIBLE:View.GONE);
        for(int n=0;n<KEYS.length;n++){
            v.setViewVisibility(LABELS[n],h>=60?View.VISIBLE:View.GONE);
            Intent launch=new Intent(c,MainActivity.class).setAction(PREFIX+ROUTES[n])
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
            v.setOnClickPendingIntent(KEYS[n],PendingIntent.getActivity(c,n,launch,FLAGS));
        }
        v.setOnClickPendingIntent(R.id.brand,PendingIntent.getActivity(c,8,
            new Intent(c,MainActivity.class).setAction(Intent.ACTION_MAIN),FLAGS));
        v.setOnClickPendingIntent(R.id.toggle,PendingIntent.getBroadcast(c,5,
            new Intent(c,GymWidget.class).setAction(PREFIX+"toggle"),FLAGS));
        v.setOnClickPendingIntent(R.id.reset,PendingIntent.getBroadcast(c,6,
            new Intent(c,GymWidget.class).setAction(PREFIX+"reset"),FLAGS));
        v.setTextViewText(R.id.toggle,w.running()?"Pause":w.saved>0?"Hald fram":"Start");
        v.setViewVisibility(R.id.live,w.running()?View.VISIBLE:View.GONE);
        v.setViewVisibility(R.id.held,w.running()?View.GONE:View.VISIBLE);
        v.setChronometer(R.id.live,now-w.elapsed(now),null,w.running()&&h>=96);
        v.setTextViewText(R.id.held,android.text.format.DateUtils.formatElapsedTime(w.saved/1000));
        return v;
    }
}
