package no.garasjegym.probe;
import org.junit.Test;
import static org.junit.Assert.*;
public class RowTest {
 @Test public void packets(){
 RowData r=new RowData();
 assertFalse(r.read(49,new byte[5]));
 assertTrue(r.read(49,new byte[]{0x10,0x27,0,(byte)136,19,0}));
 assertEquals("1:40.0",RowData.time(r.elapsed));assertEquals(5000,r.dm);
 assertTrue(r.read(50,new byte[]{0,0,0,0,0,26,-1,(byte)224,46}));
 assertEquals(26,r.rate);assertEquals(-1,r.hr);assertEquals("2:00.0",RowData.time(r.pace));
 assertTrue(r.read(51,new byte[]{0,0,0,0,44,1,63,0}));assertEquals(300,r.power);assertEquals(63,r.kcal);
 r.read(49,new byte[19]);assertEquals(-1,r.power);
 }
}
