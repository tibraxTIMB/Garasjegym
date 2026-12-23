package no.garasjegym.probe;
import org.junit.Test;
import static org.junit.Assert.*;
import java.io.*;
import java.util.concurrent.*;
public class WireTest {
 @Test(timeout=5000) public void duplex()throws Exception{
  Wire phone=new Wire(),tab=new Wire();
  PipedInputStream a=new PipedInputStream(),b=new PipedInputStream();
  DataOutputStream toTab=new DataOutputStream(new PipedOutputStream(a)),toPhone=new DataOutputStream(new PipedOutputStream(b));
  DataInputStream onTab=new DataInputStream(a),onPhone=new DataInputStream(b);
  ExecutorService x=Executors.newSingleThreadExecutor();
  try{
   tab.setPhase("work");
   assertTrue(phone.offer(2));assertFalse(phone.offer(1));
   Future<?> f=x.submit(()->{
    for(int i=0;i<2;i++)tab.frame(true,onTab,toPhone,(p,k)->{assertEquals(2,k);tab.result=1;});
    return null;
   });
   int[] got={-1,-1};
   for(int n=0;n<2;n++){
    phone.frame(false,onPhone,toTab,(p,k)->{got[0]=p;got[1]=k;});
    assertEquals("work",Wire.phases[got[0]]);assertEquals(n,got[1]);
   }
   f.get();assertEquals(0,tab.result);
  }finally{x.shutdownNow();}
 }
 @Test public void staleAndInvalid()throws Exception{
  Wire w=new Wire();assertFalse(w.offer(4));assertTrue(w.offer(1));Thread.sleep(730);assertEquals(0,w.take());
  assertTrue(w.offer(3));assertEquals(0,new Wire().take());
  try{w.frame(true,new DataInputStream(new ByteArrayInputStream(new byte[]{0x79,6})),new DataOutputStream(new ByteArrayOutputStream()),(p,k)->fail());fail();}
  catch(IOException expected){}
 }
}
