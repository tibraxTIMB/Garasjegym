package no.garasjegym.probe;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.*;
import org.robolectric.annotation.Config;
import static org.junit.Assert.*;
@RunWith(RobolectricTestRunner.class)
@Config(sdk=33)
public class TracksTest {
 @Test public void linksAndReturn(){
  try(var c=Robolectric.buildActivity(MainActivity.class).setup()){
   MainActivity m=c.get();Deck d=m.deck;
   m.mode(3);m.face.targets[6].performClick();assertEquals(0,d.profile());
   m.face.targets[6].performClick();assertEquals(0,d.profile());
   assertFalse(m.face.targets[3].isLongClickable());
   m.face.targets[3].performClick();assertEquals(6,d.profile());
   for(int j=0;j<5;j++){
    assertEquals(50+j,d.resolve(j+1));
    assertEquals(Tracks.ids[j],Tracks.id(Tracks.url(d,j)+"?si=example"));
    assertEquals(Tracks.ids[j],Tracks.id("spotify:track:"+Tracks.ids[j]));
    assertEquals(Tracks.ids[j],Tracks.id("https://open.spotify.com/intl-no/track/"+Tracks.ids[j]));
   }
   assertNull(Tracks.id("https://open.spotify.com.invalid/track/"+Tracks.ids[0]));
   assertNull(Tracks.id("https://open.spotify.com/album/"+Tracks.ids[0]));
   m.face.targets[0].performClick();
   android.content.Intent intent=Shadows.shadowOf(m).getNextStartedActivity();
   assertNull(intent);assertNotNull(m.web);assertEquals(0,m.stack.getDisplayedChild());assertFalse(m.musicScript.isEmpty());
   Tracks.edit(d,0,Tracks.ids[1],"Endra","Test","NY");
   assertEquals("NY",new Deck(m).caption(0));
   assertEquals("Endra",d.title(0));
   Tracks.edit(d,0,null,null,null,null);
   assertEquals("KING",d.caption(0));
   m.face.targets[5].performClick();assertEquals(3,d.profile());
   m.mode(5);m.mode(6);m.perform(55);assertEquals(5,d.profile());
   assertEquals(16,d.resolve(0x91));assertEquals(24,d.resolve(0x51));
  }
 }
}
