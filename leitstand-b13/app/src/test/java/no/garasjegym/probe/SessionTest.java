package no.garasjegym.probe;
import org.junit.Test;
import static org.junit.Assert.*;
public class SessionTest {
 @Test public void intervals(){
  Session s=new Session();s.rest(200);assertEquals(90,s.left(201));assertFalse(s.finished(90199));assertTrue(s.finished(90200));assertFalse(s.finished(90201));
  s.toggle(20);s.toggle(900);s.toggle(1200);assertEquals(980,s.watch(1300));
  s.adjust(-999);assertEquals(15,s.seconds);s.adjust(999);assertEquals(600,s.seconds);
  s.reset();assertEquals(0,s.watch(5000));
 }
}
