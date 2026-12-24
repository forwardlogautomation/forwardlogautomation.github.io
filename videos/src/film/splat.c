// moves the pixels of the moving parts along their real motion: used for motion blur and the frames in between
#include <math.h>
#include <stdlib.h>
#include <string.h>
// src rgb (h,w,3), mask m (h,w) 0..1, vec (h,w,2) px, depth z ; adds into acc rgb and wa
void splat(const float*src,const float*m,const float*v,const float*z,int h,int w,float k,float gain,float zref,float*acc,float*wa,int H,int W,int ox,int oy){
 for(int y=0;y<h;y++)for(int x=0;x<w;x++){int i=y*w+x;float a=m[i];if(a<.004f)continue;
  float X=x+ox+v[2*i]*k,Y=y+oy+v[2*i+1]*k;int x0=(int)floorf(X),y0=(int)floorf(Y);float fx=X-x0,fy=Y-y0;float d=expf(-14.f*(z[i]/zref));d=d<1e-12f?1e-12f:d;
  for(int b=0;b<2;b++)for(int c=0;c<2;c++){int xx=x0+c,yy=y0+b;if(xx<0||yy<0||xx>=W||yy>=H)continue;float q=(b?fy:1-fy)*(c?fx:1-fx)*a;int j=yy*W+xx;float ww=q*d*gain;float*A=acc+5*j;A[0]+=src[3*i]*ww;A[1]+=src[3*i+1]*ww;A[2]+=src[3*i+2]*ww;A[3]+=ww;A[4]+=z[i]*ww;wa[j]+=q*gain;}}}
// how far each collected pixel is hidden by the still set in front of it (1 = free)
void occ(const float*acc,const float*bz,float*o,int n){for(int i=0;i<n;i++){const float*A=acc+5*i;if(A[3]<=0){o[i]=1;continue;}float z=A[4]/A[3];float t=(bz[i]*1.004f+.012f-z)/(.004f*z+.012f)+1.f;o[i]=t<0?0:t>1?1:t;}}
void over(float*img,const float*acc,const float*wa,const float*o,int n){for(int i=0;i<n;i++){float a=wa[i];if(a<=.003f)continue;if(a>1)a=1;a=a>.985f?1:a;a*=o[i];const float*A=acc+5*i;float s=1.f/A[3];for(int c=0;c<3;c++)img[3*i+c]=img[3*i+c]*(1-a)+A[c]*s*a;}}
