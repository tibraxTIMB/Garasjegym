package no.garasjegym.probe;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.*;
import org.robolectric.annotation.Config;
import static org.junit.Assert.*;
@RunWith(RobolectricTestRunner.class)
@Config(sdk=33)
public class StartGymTest {
 @Test public void singleButton(){
  try(var c=Robolectric.buildActivity(MainActivity.class).setup()){
   MainActivity m=c.get();m.mode(2);assertEquals(57,m.deck.resolve(1));
   m.face.targets[0].performClick();assertEquals(1,m.stack.getDisplayedChild());
   assertEquals(android.view.View.VISIBLE,m.startStrip.getVisibility());
   int t=m.songTicket;m.startGym();assertEquals(t,m.songTicket);
   assertNull(Shadows.shadowOf(m).getNextStartedActivity());
   m.cancelGym();assertEquals(android.view.View.GONE,m.startStrip.getVisibility());
   m.timerPhase="work";m.startGym();assertEquals(-1,m.gymTicket);
   assertTrue(MainActivity.partyBoxName("JBL PartyBox 110"));
   assertFalse(MainActivity.partyBoxName("Headphones"));
   assertFalse(MainActivity.partyBoxName("JBL PartyBox 310"));
   Hue h=new Hue(m);h.lamp="test";h.prepareGym(100);
   assertTrue(h.auto);assertEquals(1,h.scene);
   h.observe("idle",5000);h.observe("idle",12000);assertEquals(1,h.scene);
   h.observe("work",14000);assertEquals(2,h.scene);h.close();
  }
 }
}
