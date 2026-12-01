import { useState, useRef, useEffect, ReactNode } from 'react';

interface ImageWithOverlayProps {
  imageUrl: string;
  children: (dimensions: { width: number; height: number }) => ReactNode;
  className?: string;
}

export const ImageWithOverlay = ({ imageUrl, children, className = '' }: ImageWithOverlayProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [imageDimensions, setImageDimensions] = useState({ width: 0, height: 0 });
  const [imageOffset, setImageOffset] = useState({ left: 0, top: 0 });

  const updateDimensions = () => {
    if (imgRef.current && containerRef.current) {
      const img = imgRef.current;
      const container = containerRef.current;
      
      // Get the natural aspect ratio of the image
      const naturalWidth = img.naturalWidth;
      const naturalHeight = img.naturalHeight;
      
      if (naturalWidth === 0 || naturalHeight === 0) return;
      
      // Get the rendered size of the img element
      const containerRect = container.getBoundingClientRect();
      const containerWidth = containerRect.width;
      const containerHeight = containerRect.height;
      
      // Calculate actual rendered image dimensions within the container
      // accounting for object-fit: contain
      const naturalAspect = naturalWidth / naturalHeight;
      const containerAspect = containerWidth / containerHeight;
      
      let renderedWidth: number;
      let renderedHeight: number;
      let offsetLeft = 0;
      let offsetTop = 0;
      
      if (naturalAspect > containerAspect) {
        // Image is wider than container - width constrained
        renderedWidth = containerWidth;
        renderedHeight = containerWidth / naturalAspect;
        offsetTop = (containerHeight - renderedHeight) / 2;
      } else {
        // Image is taller than container - height constrained
        renderedHeight = containerHeight;
        renderedWidth = containerHeight * naturalAspect;
        offsetLeft = (containerWidth - renderedWidth) / 2;
      }
      
      console.log('📐 ImageWithOverlay dimensions:', { 
        natural: { naturalWidth, naturalHeight },
        container: { containerWidth, containerHeight },
        rendered: { renderedWidth, renderedHeight },
        offset: { offsetLeft, offsetTop }
      });
      
      if (renderedWidth > 0 && renderedHeight > 0) {
        setImageDimensions({ width: renderedWidth, height: renderedHeight });
        setImageOffset({ left: offsetLeft, top: offsetTop });
      }
    }
  };

  useEffect(() => {
    const img = imgRef.current;
    if (img) {
      if (img.complete && img.naturalWidth > 0) {
        setTimeout(updateDimensions, 100);
      }
      img.onload = () => {
        setTimeout(updateDimensions, 100);
      };
    }

    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, [imageUrl]);

  return (
    <div className={`flex items-center justify-center ${className}`}>
      <div ref={containerRef} className="relative inline-block">
        <img 
          ref={imgRef}
          src={imageUrl} 
          alt="Creative" 
          className="max-w-full max-h-[70vh] object-contain block"
        />
        {imageDimensions.width > 0 && imageDimensions.height > 0 && (
          <div 
            className="absolute"
            style={{ 
              width: imageDimensions.width, 
              height: imageDimensions.height,
              left: imageOffset.left,
              top: imageOffset.top
            }}
          >
            {children(imageDimensions)}
          </div>
        )}
      </div>
    </div>
  );
};