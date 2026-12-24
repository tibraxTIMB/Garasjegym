package no.garasjegym.probe;
import android.media.AudioManager;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.*;
import org.robolectric.annotation.Config;
import static org.junit.Assert.*;
@RunWith(RobolectricTestRunner.class)
@Config(sdk=33)
public class MusicTest {
 @Test public void wheels(){
  InputFilter.Wheels w=new InputFilter.Wheels();
  assertTrue(w.allow(0x61,0));assertTrue(w.allow(0x51,1));assertTrue(w.allow(0x91,2));
  for(int n=20;n<600;n+=20)assertFalse(w.allow(0x61,n));
  assertTrue(w.allow(0x60,900));
  Deck d=new Deck(RuntimeEnvironment.getApplication());
  assertTrue(d.bind(11,0x50,true));assertEquals(13,d.resolve(d.route(0x50)));
  assertEquals(11,d.resolve(d.route(0x51)));assertEquals(24,d.resolve(d.route(0x61)));
  d.set(11,5,1,"BAR","Sett");assertEquals(5,d.resolve(0x35));assertEquals(13,d.resolve(d.route(0x50)));
 }
 @Test public void duckAndRestore(){
  AudioManager a=RuntimeEnvironment.getApplication().getSystemService(AudioManager.class);
  Sound s=new Sound(a);Sound.duck=15;
  a.setStreamVolume(AudioManager.STREAM_MUSIC,s.max()-1,0);
  int original=s.volume();s.act(5);assertEquals(s.max()*15/100,s.volume());assertTrue(s.damped());
  s.act(5);assertEquals(original,s.volume());assertFalse(s.damped());
  s.act(5);a.setStreamVolume(AudioManager.STREAM_MUSIC,1,0);s.act(5);assertTrue(s.volume()<=1);
 }
}
