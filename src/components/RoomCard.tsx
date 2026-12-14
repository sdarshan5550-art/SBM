import React, { useState } from 'react';
import { RoomType, RoomAvailabilityResult } from '../types';
import { Users, BedDouble, CheckCircle, Wifi, Tv, Wind, Coffee, Droplets, AlertTriangle, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { DEFAULT_PHOTOS } from '../data/mockPhotos';
import { ManagedImageDisplay } from './ManagedImageDisplay';

interface RoomCardProps {
  room: RoomType;
  availabilityResult?: RoomAvailabilityResult;
  onSelect: (room: RoomType, result?: RoomAvailabilityResult) => void;
}

export const RoomCard: React.FC<RoomCardProps> = ({ room, availabilityResult, onSelect }) => {
  const [currentImgIndex, setCurrentImgIndex] = useState(0);
  const hasConfiguredPrice = Number(room.price_per_night) > 0;
  // Without guest-selected dates, do not claim that inventory is available.
  // The booking flow performs the authoritative date-specific availability check.
  const isAvailable = hasConfiguredPrice && Number(room.total_rooms) > 0 && (availabilityResult ? availabilityResult.isAvailable : true);
  const availableCount = availabilityResult?.availableRooms ?? 0;
  const hasDateAvailability = Boolean(availabilityResult);

  const isSuperDeluxe = room.room_code === 'super-deluxe' || room.id === 'room-sbm-super-deluxe';
  const isTaxInclusive = Boolean(room.is_tax_inclusive);

  // Availability status helpers for guest-facing presentation (free of admin jargon)
  const getUnavailableBadge = (): string => {
    if (room.total_rooms === 0 || (availabilityResult && availabilityResult.totalRooms === 0)) {
      return 'Currently Not Available';
    }
    if (availabilityResult && (availabilityResult.availableRooms === undefined || availabilityResult.availableRooms === null)) {
      return 'Availability Currently Unavailable';
    }
    return 'Sold Out';
  };

  const getUnavailableButton = (): string => {
    if (!hasConfiguredPrice) return 'BOOKING UNAVAILABLE';
    if (room.total_rooms === 0 || (availabilityResult && availabilityResult.totalRooms === 0)) {
      return 'CURRENTLY NOT AVAILABLE';
    }
    if (availabilityResult && (availabilityResult.availableRooms === undefined || availabilityResult.availableRooms === null)) {
      return 'AVAILABILITY CURRENTLY UNAVAILABLE';
    }
    return 'SOLD OUT';
  };

  // If admin has uploaded photos for Super Deluxe, display them in the carousel.
  // Otherwise, fall back to the elegant image-free presentation without reusing Deluxe/Family photos.
  const hasUploadedPhotos = Boolean(room.images && room.images.length > 0);
  const showPhotoCarousel = !isSuperDeluxe || hasUploadedPhotos;
  const images = hasUploadedPhotos
    ? room.images!
    : (room.room_code === 'family' ? [DEFAULT_PHOTOS.familySuite] : (isSuperDeluxe ? [] : [DEFAULT_PHOTOS.deluxeRoom]));

  const handlePrevImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentImgIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  };

  const handleNextImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentImgIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  };

  return (
    <div className="bg-white border border-[#C5A059]/20 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col md:flex-row group">
      {/* Left Area: Photo Carousel or Elegant Image-Free Presentation for Super Deluxe */}
      {showPhotoCarousel && images.length > 0 ? (
        <div className="md:w-5/12 relative h-64 md:h-auto overflow-hidden bg-stone-100 shrink-0">
          <ManagedImageDisplay
            src={images[currentImgIndex] || images[0]}
            alt={`${room.name} view ${currentImgIndex + 1}`}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            fallbackType={room.room_code === 'deluxe' ? 'deluxe' : (room.room_code === 'super-deluxe' ? 'super-deluxe' : 'family')}
          />

          {/* Image Controls if multiple photos */}
          {images.length > 1 && (
            <>
              <button
                onClick={handlePrevImage}
                className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/80 text-white p-1.5 rounded-full transition-opacity opacity-80 md:opacity-0 md:group-hover:opacity-100 z-10 cursor-pointer"
                title="Previous photo"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={handleNextImage}
                className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/80 text-white p-1.5 rounded-full transition-opacity opacity-80 md:opacity-0 md:group-hover:opacity-100 z-10 cursor-pointer"
                title="Next photo"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              {/* Dots */}
              <div className="absolute bottom-3 left-0 right-0 z-10 flex justify-center items-center gap-1.5">
                {images.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={(e) => {
                      e.stopPropagation();
                      setCurrentImgIndex(idx);
                    }}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === currentImgIndex
                        ? 'w-5 bg-[#C5A059]'
                        : 'w-1.5 bg-white/70 hover:bg-white'
                    }`}
                    title={`Photo ${idx + 1}`}
                  />
                ))}
              </div>
            </>
          )}

          {/* Availability Badge */}
          <div className="absolute top-3 left-3 z-10">
            {!hasDateAvailability && hasConfiguredPrice ? (
              <span className="bg-[#1A1A1A]/85 text-white border border-[#C5A059]/40 text-[10px] font-semibold uppercase tracking-widest px-3 py-1 shadow-sm backdrop-blur-sm">
                Check Dates for Availability
              </span>
            ) : isAvailable ? (
              <span className="bg-[#1A1A1A]/85 text-white border border-[#C5A059]/40 text-[10px] font-semibold uppercase tracking-widest px-3 py-1 shadow-sm backdrop-blur-sm flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#C5A059] animate-pulse" />
                {availableCount} Room{availableCount > 1 ? 's' : ''} Available
              </span>
            ) : (
              <span className="bg-stone-900/90 text-stone-200 border border-stone-700 text-[10px] font-semibold uppercase tracking-widest px-3 py-1 shadow-sm backdrop-blur-sm flex items-center gap-1.5">
                <AlertTriangle className="w-3 h-3 text-[#C5A059]" />
                {getUnavailableBadge()}
              </span>
            )}
          </div>

          {/* Image Counter Badge */}
          {images.length > 1 && (
            <div className="absolute top-3 right-3 z-10 bg-black/60 text-white text-[9px] font-mono px-2 py-0.5 rounded backdrop-blur-sm">
              {currentImgIndex + 1} / {images.length}
            </div>
          )}
        </div>
      ) : (
        /* Image-Free Presentation for Super Deluxe (no photos or placeholder images) */
        <div className="md:w-5/12 relative min-h-[220px] md:h-auto overflow-hidden bg-gradient-to-br from-[#1C1C1C] via-[#242424] to-[#141414] p-6 flex flex-col justify-between border-b md:border-b-0 md:border-r border-[#C5A059]/20 shrink-0">
          {/* Availability Badge */}
          <div className="z-10">
            {!hasDateAvailability && hasConfiguredPrice ? (
              <span className="bg-[#1A1A1A]/90 text-white border border-[#C5A059]/50 text-[10px] font-semibold uppercase tracking-widest px-3 py-1 w-fit">
                Check Dates for Availability
              </span>
            ) : isAvailable ? (
              <span className="bg-[#1A1A1A]/90 text-white border border-[#C5A059]/50 text-[10px] font-semibold uppercase tracking-widest px-3 py-1 shadow-sm flex items-center gap-1.5 w-fit">
                <span className="w-1.5 h-1.5 rounded-full bg-[#C5A059] animate-pulse" />
                {availableCount} Room{availableCount > 1 ? 's' : ''} Available
              </span>
            ) : (
              <span className="bg-stone-900/90 text-stone-300 border border-stone-700 text-[10px] font-semibold uppercase tracking-widest px-3 py-1 shadow-sm flex items-center gap-1.5 w-fit">
                <AlertTriangle className="w-3 h-3 text-[#C5A059]" />
                {getUnavailableBadge()}
              </span>
            )}
          </div>

          <div className="my-auto py-5 text-center space-y-2.5">
            <div className="w-11 h-11 mx-auto rounded-full bg-[#C5A059]/15 border border-[#C5A059]/40 flex items-center justify-center text-[#C5A059]">
              <BedDouble className="w-5 h-5" />
            </div>
            <div className="text-[10px] uppercase font-bold tracking-[0.25em] text-[#C5A059]">
              SBM Hotel Salasar
            </div>
            <div className="text-xl font-serif font-medium text-white tracking-wide">
              {room.name}
            </div>
            <p className="text-xs text-stone-300">
              Double Occupancy &bull; 1 King Size Bed
            </p>
            <div className="inline-block px-2.5 py-1 bg-white/5 border border-white/10 text-[10px] text-stone-400 uppercase tracking-wider">
              Tariff Inclusive of GST
            </div>
          </div>

          <div className="text-center pt-2 border-t border-stone-800">
            <span className="text-[10px] text-stone-400">
              Spacious King-Bed Category
            </span>
          </div>
        </div>
      )}

      {/* Details Container */}
      <div className="p-5 md:p-6 md:w-7/12 flex flex-col justify-between space-y-4">
        <div>
          <div className="flex justify-between items-start gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-serif text-[#1A1A1A] group-hover:text-[#C5A059] transition-colors font-medium">
                  {room.name}
                </h3>
                {isTaxInclusive && Number(room.tax_percent || 0) > 0 && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 bg-[#C5A059]/15 text-[#8C6D23] border border-[#C5A059]/30 rounded-xs">
                    Incl. GST
                  </span>
                )}
              </div>
              <p className="text-xs text-[#666666] mt-1 line-clamp-2 leading-relaxed">
                {room.description}
              </p>
            </div>
            <div className="text-right shrink-0">
              {hasConfiguredPrice && Number(room.total_rooms) > 0 && (!availabilityResult || availabilityResult.isAvailable) && <div className="text-xl font-serif font-bold text-[#C5A059]">₹{Number(room.price_per_night).toLocaleString('en-IN')}</div>}
              {hasConfiguredPrice && (!availabilityResult || availabilityResult.isAvailable) && <div className="text-[9px] text-[#888888] font-medium uppercase tracking-wider">
                {Number(room.tax_percent || 0) === 0 ? 'per night' : (isTaxInclusive ? 'per night (inclusive of GST)' : `per night + ${room.tax_percent}% GST`)}
              </div>}
            </div>
          </div>

          {/* Key Specs */}
          <div className="flex flex-wrap gap-4 py-2.5 text-xs text-[#666666] border-y border-stone-100 my-3">
            <span className="flex items-center gap-1.5 font-medium">
              <Users className="w-3.5 h-3.5 text-[#C5A059]" />
              Double Occupancy ({room.capacity} Guests)
            </span>
            <span className="flex items-center gap-1.5 font-medium">
              <BedDouble className="w-3.5 h-3.5 text-[#C5A059]" />
              {room.bed_information}
            </span>
          </div>

          {/* Amenities Section */}
          {isSuperDeluxe ? (
            /* Dedicated Super Deluxe Amenities layout: In-Room Tea Amenities & Bathroom Amenities */
            <div className="space-y-3 pt-1">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#C5A059] mb-1.5 flex items-center gap-1.5">
                  <Coffee className="w-3.5 h-3.5 text-[#C5A059]" />
                  <span>In-Room Tea Amenities</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-xs text-[#555555]">
                  <span className="flex items-center gap-1.5 truncate">
                    <CheckCircle className="w-3 h-3 text-[#C5A059] shrink-0" />
                    Tea Kit
                  </span>
                  <span className="flex items-center gap-1.5 truncate">
                    <CheckCircle className="w-3 h-3 text-[#C5A059] shrink-0" />
                    2 Cups
                  </span>
                  <span className="flex items-center gap-1.5 truncate">
                    <CheckCircle className="w-3 h-3 text-[#C5A059] shrink-0" />
                    2 Glasses
                  </span>
                  <span className="flex items-center gap-1.5 truncate">
                    <CheckCircle className="w-3 h-3 text-[#C5A059] shrink-0" />
                    Electric Kettle
                  </span>
                </div>
              </div>

              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#C5A059] mb-1.5 flex items-center gap-1.5">
                  <Droplets className="w-3.5 h-3.5 text-[#C5A059]" />
                  <span>Bathroom Amenities</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-xs text-[#555555]">
                  <span className="flex items-center gap-1.5 truncate">
                    <CheckCircle className="w-3 h-3 text-[#C5A059] shrink-0" />
                    2 Bath Towels
                  </span>
                  <span className="flex items-center gap-1.5 truncate">
                    <CheckCircle className="w-3 h-3 text-[#C5A059] shrink-0" />
                    Shampoo
                  </span>
                  <span className="flex items-center gap-1.5 truncate">
                    <CheckCircle className="w-3 h-3 text-[#C5A059] shrink-0" />
                    Hand Soap
                  </span>
                  <span className="flex items-center gap-1.5 truncate">
                    <CheckCircle className="w-3 h-3 text-[#C5A059] shrink-0" />
                    Moisturizer
                  </span>
                </div>
              </div>
            </div>
          ) : (
            /* Standard Amenities Grid for other room categories */
            <div className="grid grid-cols-2 gap-2 text-xs text-[#666666]">
              {room.amenities.slice(0, 4).map((amenity, i) => (
                <span key={i} className="flex items-center gap-1.5 truncate">
                  <CheckCircle className="w-3.5 h-3.5 text-[#C5A059] shrink-0" />
                  {amenity}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Pricing Calculation Summary if searching */}
        {availabilityResult && hasConfiguredPrice && Number(room.total_rooms) > 0 && availabilityResult.isAvailable && (
          <div className="bg-[#FDFCFB] p-3 border border-stone-200 text-xs flex justify-between items-center">
            <div>
              <span className="text-[#666666]">Total for {availabilityResult.nights} Night(s):</span>
              <span className="ml-2 font-bold text-[#1A1A1A] font-serif text-sm">₹{availabilityResult.totalAmount.toLocaleString('en-IN')}</span>
              <span className="text-[10px] text-[#999999] ml-1">
                {isTaxInclusive ? '(inclusive of GST)' : '(incl. GST)'}
              </span>
            </div>
          </div>
        )}

        {/* Action Button */}
        <div>
          <button
            disabled={!isAvailable}
            onClick={() => onSelect(room, availabilityResult)}
            className={`w-full py-3 px-5 text-[11px] uppercase tracking-[0.15em] font-semibold transition-colors duration-200 flex items-center justify-center gap-2 cursor-pointer ${
              isAvailable
                ? 'bg-[#1A1A1A] hover:bg-[#C5A059] text-white shadow-sm'
                : 'bg-stone-200 text-stone-400 cursor-not-allowed'
            }`}
          >
            {isAvailable
              ? 'SELECT THIS ROOM'
              : getUnavailableButton()}
          </button>
        </div>
      </div>
    </div>
  );
};
