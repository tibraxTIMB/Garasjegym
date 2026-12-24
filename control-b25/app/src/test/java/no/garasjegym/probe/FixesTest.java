package no.garasjegym.probe;
import android.net.Uri;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.*;
import org.robolectric.annotation.Config;
import static org.junit.Assert.*;
@RunWith(RobolectricTestRunner.class)
@Config(sdk=33)
public class FixesTest {
 @Test public void map(){
  Deck d=new Deck(RuntimeEnvironment.getApplication());
  WheelSetup w=new WheelSetup();
  assertFalse(w.take(1));assertTrue(w.take(0x50));assertFalse(w.take(0x51));
  w.save(d);assertEquals(16,d.resolve(d.route(0x91)));
  assertTrue(w.take(0x35));assertFalse(w.take(0x51));assertTrue(w.take(0x91));
  assertFalse(w.take(0x35));assertTrue(w.take(0x33));assertTrue(w.take(0x61));assertTrue(w.take(0x34));
  assertTrue(w.done());w.save(d);d=new Deck(RuntimeEnvironment.getApplication());
  assertEquals(16,d.resolve(d.route(0x50)));assertEquals(14,d.resolve(d.route(0x51)));
  assertEquals(12,d.resolve(d.route(0x35)));assertEquals(22,d.resolve(d.route(0x33)));assertEquals(15,d.resolve(d.route(0x34)));
  assertEquals(24,d.resolve(d.route(0x91)));assertEquals(13,d.resolve(d.route(0x61)));
 }
 @Test public void spotify(){
  String gg=MainActivity.URL;
  SpotifyGate g=new SpotifyGate();
  String auth="https://accounts.spotify.com/authorize?response_type=code&code_challenge_method=S256&state=abc&redirect_uri="+Uri.encode(gg);
  assertFalse(g.allow(gg,Uri.parse("https://accounts.spotify.com/login")));
  assertFalse(g.allow(gg,Uri.parse(auth+"evil")));
  assertFalse(g.allow(gg,Uri.parse(auth.replace(".com/",".com.invalid/"))));
  assertTrue(g.allow(gg,Uri.parse(auth)));
  assertTrue(g.allow(auth,Uri.parse("https://accounts.spotify.com/login")));
  assertFalse(g.allow(auth,Uri.parse("https://example.org/")));
  assertTrue(g.allow(auth,Uri.parse(gg+"?code=test")));assertFalse(g.signingIn);
 }
}
