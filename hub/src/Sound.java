package no.garasjegym.start;
import android.media.*;
import android.view.KeyEvent;
import android.os.SystemClock;
import static android.media.AudioManager.*;
final class Sound extends AudioDeviceCallback {
 static boolean direct; static int duck=15,step=1;
 final AudioManager audio;
 int saved=-1,low=-1;
 Sound(AudioManager a){audio=a;}
 @Override public void onAudioDevicesAdded(AudioDeviceInfo[] a){saved=-1;}
 @Override public void onAudioDevicesRemoved(AudioDeviceInfo[] a){saved=-1;}
 int volume(){return audio.getStreamVolume(STREAM_MUSIC);}
 boolean damped(){return saved>low&&volume()==low;}
 int max(){return audio.getStreamMaxVolume(STREAM_MUSIC);}
 String act(int id){
  String msg=new String[]{"Førre","Spel/pause","Neste","Volum −","Demp","Volum +"}[id-1];
  int v=volume();
  if(id<=3){
    int k=id==1?KeyEvent.KEYCODE_MEDIA_PREVIOUS:id==2?KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE:KeyEvent.KEYCODE_MEDIA_NEXT;
    long t=SystemClock.uptimeMillis();
    for(int a=0;a<=1;a++)audio.dispatchMediaKeyEvent(new KeyEvent(t,SystemClock.uptimeMillis(),a,k,0));
    return msg+" · sendt til Android";
  }
  if(audio.isVolumeFixed())return "Android melder fast volum";
  int dest;
  if(id==5){
   if(saved>=0&&low==v){dest=saved;saved=-1;msg="Tilbake";}
   else {saved=v;dest=low=Math.min(v,max()*duck/100);}
  }else {
   saved=-1;dest=Math.min(max(),Math.max(0,v+(id==4?-step:step)));
  }
  if(!direct&&step==1&&(id==4||id==6))audio.adjustStreamVolume(STREAM_MUSIC,id==4?ADJUST_LOWER:ADJUST_RAISE,FLAG_SHOW_UI);
  else audio.setStreamVolume(STREAM_MUSIC,dest,FLAG_SHOW_UI);
  return msg+" · "+v+" → "+volume()+" / "+max();
 }
}

