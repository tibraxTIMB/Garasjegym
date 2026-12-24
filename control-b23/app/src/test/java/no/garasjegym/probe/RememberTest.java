package no.garasjegym.probe;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.*;
import org.robolectric.annotation.Config;
import static org.junit.Assert.*;
@RunWith(RobolectricTestRunner.class)
@Config(sdk=33)
public class RememberTest {
 @Test public void rememberAcrossInstances(){
  try(var first=Robolectric.buildActivity(MainActivity.class).setup()){
   MainActivity a=first.get();
   new Rower(a).remember("AA:BB:CC:DD:EE:11");
   a.deck.p.edit().putBoolean("resumeDock",true).putBoolean("icons",true).putString("bikeComponent","bike/Activity").apply();
  }
  try(var next=Robolectric.buildActivity(MainActivity.class).setup()){
   MainActivity a=next.get();
   Rower r=new Rower(a);r.rejoin=true;
   assertTrue(r.matches("AA:BB:CC:DD:EE:11"));assertFalse(r.matches("AA:BB:CC:DD:EE:12"));
   assertTrue(a.deck.p.getBoolean("icons",false));assertTrue(a.deck.p.getBoolean("resumeDock",false));
   assertEquals("bike/Activity",a.deck.p.getString("bikeComponent",""));
   r.show();r.forget();r.dialog.dismiss();
   assertTrue(new Rower(a).remembered().isEmpty());
  }
 }
 @Test public void sameWebView(){
  try(var c=Robolectric.buildActivity(MainActivity.class).setup()){
   MainActivity a=c.get();a.jumpGG.performClick();assertEquals(1,a.stack.getDisplayedChild());var original=a.web;
   assertEquals(android.view.View.VISIBLE,a.gymBar.getVisibility());
   a.gymBar.getChildAt(0).performClick();assertEquals(0,a.stack.getDisplayedChild());
   a.jumpGG.performClick();assertSame(original,a.web);
   a.setGymBar(true);assertEquals(android.view.View.VISIBLE,a.gymBar.getVisibility());
   assertEquals(1,a.webStatus.getMaxLines());
   a.setGymBar(false);assertEquals(android.view.View.GONE,a.gymBar.getVisibility());
   assertTrue(original.getSettings().getDomStorageEnabled());
   a.onBackPressed();a.openGG();assertSame(original,a.web);
  }
 }
}
