package no.garasjegym.probe;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.*;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowAlertDialog;
import static org.junit.Assert.*;
@RunWith(RobolectricTestRunner.class)
@Config(sdk=33)
public class WorkoutMenuTest {
 @Test public void phone(){exercise();}
 @Test @Config(qualifiers="w1024dp-h720dp-land") public void tablet(){exercise();}
 void exercise(){
  try(var c=Robolectric.buildActivity(MainActivity.class).setup()){
   MainActivity m=c.get();m.openGG();var original=m.web;
   for(String phase:new String[]{"idle","prepare","work","rest","paused","done"}){
    m.timerPhase=phase;m.webStatus.performClick();
    var dlg=ShadowAlertDialog.getLatestAlertDialog();
    assertTrue(dlg.isShowing());dlg.dismiss();
   }
   m.perform(28);assertTrue(m.mixer.isShowing());m.mixer.dismiss();
   for(int action:new int[]{11,12,13,50,51,52,53,54})m.perform(action);
   assertNull(Shadows.shadowOf(m).getNextStartedActivity());
   assertSame(original,m.web);assertEquals(1,m.stack.getDisplayedChild());
   m.onBackPressed();m.musicMenu();assertTrue(m.mixer.isShowing());m.mixer.dismiss();
   assertSame(original,m.web);assertEquals(0,m.stack.getDisplayedChild());
  }
 }
}
