package no.garasjegym.probe;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.*;
import org.robolectric.annotation.Config;
import static org.junit.Assert.*;
@RunWith(RobolectricTestRunner.class)
@Config(sdk=33)
public class ConsoleTest {
 @Test public void phone(){panel(false);}
 @Test @Config(qualifiers="w1024dp-h720dp-land") public void tablet(){panel(true);}
 void panel(boolean wide){
  try(var c=Robolectric.buildActivity(MainActivity.class).setup()){
   MainActivity m=c.get();
   assertEquals(wide?0:1,m.rootContent.getOrientation());
   Deck d=m.deck;
   assertEquals(Deck.names.length,Deck.symbols.length);
   for(int k=0;k<7;k++){
    m.put("profile",k);m.changed();
    assertEquals(11,d.resolve(0x60));assertEquals(13,d.resolve(0x61));
    assertEquals(12,d.resolve(0x33));assertEquals(22,d.resolve(0x34));assertEquals(15,d.resolve(0x35));
    for(int i=0;i<12;i++)assertEquals(d.action(i),d.resolve(Deck.keys[i]));
   }
   for(int i=0;i<3;i++){
    m.face.targets[i+6].performClick();
    assertEquals(i,d.profile());assertEquals(22,d.resolve(6));
    assertEquals(14,d.resolve(0x90));assertEquals(16,d.resolve(0x91));
    for(int n:new int[]{0x50}){assertEquals(23,d.resolve(n));assertEquals(24,d.resolve(n+1));}
   }
   assertEquals(Deck.names.length,Deck.shortNames.length);
   for(int from=0;from<7;from++)for(int i=0;i<3;i++){
    d.choose(from);int a=d.resolve(d.route(Deck.keys[6+i]));
    assertEquals(i,d.destination(a));d.choose(i);assertEquals(i,d.destination(a));
   }
   m.mode(0);d.set(3,28,1,"SPOT","Min");m.mode(2);m.mode(0);
   assertEquals(28,d.resolve(4));d.reset();assertEquals(56,d.resolve(4));
   m.mode(5);assertEquals(48,d.resolve(4));assertEquals(49,d.resolve(5));assertEquals(15,d.resolve(6));m.mode(2);
   m.mode(3);assertEquals(3,d.profile());assertEquals(34,d.resolve(4));
   m.mode(4);assertEquals(4,d.profile());assertEquals(35,d.resolve(4));
   m.face.targets[8].performClick();assertEquals(2,d.profile());assertEquals(33,d.resolve(4));
   Hue h=new Hue(m);h.lamp="test";h.phase="work";h.mode(true);h.dim(-5);assertTrue(h.auto);assertEquals(2,h.scene);assertEquals(60,h.brightness);
   h.phase("rest");assertTrue(h.auto);assertEquals(3,h.scene);assertEquals(60,h.brightness);h.observe("soon",100);assertEquals(1,h.scene);assertEquals(60,h.brightness);
   h.observe("work",5100);assertEquals(2,h.scene);int rev=h.rev;
   h.observe("work",5200);assertEquals(rev,h.rev);
   h.observe("idle",5400);assertEquals(2,h.scene);
   h.observe("paused",5500);assertEquals(3,h.scene);
   h.prefs.edit().putBoolean("cue5",false).apply();h.observe("soon",6200);assertEquals(3,h.scene);
   h.observe("done",6600);assertEquals(4,h.scene);
   h.observe("idle",10000);assertEquals(4,h.scene);
   h.observe("idle",18600);assertEquals(0,h.scene);
   h.manual(1);h.observe("work",21000);assertFalse(h.auto);assertEquals(1,h.scene);h.close();
   assertEquals(16,d.resolve(0x91));
   d.set(0,5,2,"BAR","Sett");assertEquals(5,d.resolve(1));assertEquals("Sett",d.title(0));
   m.perform(d.resolve(1));assertEquals(1,m.session.sets);assertTrue(m.session.end>0);
   m.perform(6);assertEquals(0,m.session.sets);
   m.put("profile",0);assertEquals(11,d.resolve(1));
   m.put("profile",2);d.reset();assertEquals(57,d.resolve(1));Deck.timerOpen=true;assertEquals(1,d.resolve(1));Deck.timerOpen=false;
   m.usbSetup();m.edit(0);m.soundSettings();m.trainSettings();m.sceneEditor(2);
  }
 }
}
