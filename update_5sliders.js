const fs = require('fs');

const imgA = 'data:image/jpeg;base64,' + fs.readFileSync('assets/slider-a.jpg').toString('base64');
const imgB = 'data:image/jpeg;base64,' + fs.readFileSync('assets/slider-b.jpg').toString('base64');
const imgC = 'data:image/jpeg;base64,' + fs.readFileSync('assets/slider-c.jpg').toString('base64');
const imgD = 'data:image/jpeg;base64,' + fs.readFileSync('assets/slider-d.jpg').toString('base64');
const imgE = 'data:image/jpeg;base64,' + fs.readFileSync('assets/slider-e.jpg').toString('base64');

// Read existing index.html and update the hero slider section and GCash QR code
let htmlContent = fs.readFileSync('index.html', 'utf8');

// Replace the hero slider HTML block with all 5 slides (slider-a through slider-e)
const oldSliderRegex = /<div id="hero-slider"[^>]*>[\s\S]*?<\/div>\s*<\/div>\s*<\/div>\s*<!-- Slider Navigation Arrows -->/m;

const newSliderHtml = `<div id="hero-slider" class="relative w-full h-[340px] sm:h-[380px] overflow-hidden">
                                
                                <!-- Slide 1: Slider A -->
                                <div class="hero-slide absolute inset-0 transition-opacity duration-700 ease-in-out opacity-100 z-10" data-index="0">
                                    <img src="${imgA}" alt="PSHS Reviewer Slider A" class="w-full h-full object-cover">
                                    <div class="absolute inset-0 bg-gradient-to-t from-navy-950 via-transparent to-transparent opacity-90"></div>
                                    <div class="absolute bottom-4 left-4 right-4 text-center">
                                        <span class="px-3 py-1 rounded-full bg-cyan-500/80 text-navy-950 text-xs font-bold uppercase tracking-wider">Variation A: Scholar Excellence</span>
                                    </div>
                                </div>

                                <!-- Slide 2: Slider B -->
                                <div class="hero-slide absolute inset-0 transition-opacity duration-700 ease-in-out opacity-0 z-0" data-index="1">
                                    <img src="${imgB}" alt="PSHS Reviewer Slider B" class="w-full h-full object-cover">
                                    <div class="absolute inset-0 bg-gradient-to-t from-navy-950 via-transparent to-transparent opacity-90"></div>
                                    <div class="absolute bottom-4 left-4 right-4 text-center">
                                        <span class="px-3 py-1 rounded-full bg-emerald-500/80 text-navy-950 text-xs font-bold uppercase tracking-wider">Variation B: STEM Mastery</span>
                                    </div>
                                </div>

                                <!-- Slide 3: Slider C -->
                                <div class="hero-slide absolute inset-0 transition-opacity duration-700 ease-in-out opacity-0 z-0" data-index="2">
                                    <img src="${imgC}" alt="PSHS Reviewer Slider C" class="w-full h-full object-cover">
                                    <div class="absolute inset-0 bg-gradient-to-t from-navy-950 via-transparent to-transparent opacity-90"></div>
                                    <div class="absolute bottom-4 left-4 right-4 text-center">
                                        <span class="px-3 py-1 rounded-full bg-blue-500/80 text-white text-xs font-bold uppercase tracking-wider">Variation C: Analytical Focus</span>
                                    </div>
                                </div>

                                <!-- Slide 4: Slider D -->
                                <div class="hero-slide absolute inset-0 transition-opacity duration-700 ease-in-out opacity-0 z-0" data-index="3">
                                    <img src="${imgD}" alt="PSHS Reviewer Slider D" class="w-full h-full object-cover">
                                    <div class="absolute inset-0 bg-gradient-to-t from-navy-950 via-transparent to-transparent opacity-90"></div>
                                    <div class="absolute bottom-4 left-4 right-4 text-center">
                                        <span class="px-3 py-1 rounded-full bg-indigo-500/80 text-white text-xs font-bold uppercase tracking-wider">Variation D: Practice Sets A, B & C</span>
                                    </div>
                                </div>

                                <!-- Slide 5: Slider E -->
                                <div class="hero-slide absolute inset-0 transition-opacity duration-700 ease-in-out opacity-0 z-0" data-index="4">
                                    <img src="${imgE}" alt="PSHS Reviewer Slider E" class="w-full h-full object-cover">
                                    <div class="absolute inset-0 bg-gradient-to-t from-navy-950 via-transparent to-transparent opacity-90"></div>
                                    <div class="absolute bottom-4 left-4 right-4 text-center">
                                        <span class="px-3 py-1 rounded-full bg-teal-500/80 text-navy-950 text-xs font-bold uppercase tracking-wider">Variation E: Complete NCE Readiness</span>
                                    </div>
                                </div>

                            </div>

                            <!-- Slider Navigation Arrows -->
                            <button onclick="prevSlide()" class="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center transition-all z-20 shadow-lg" aria-label="Previous Slide">
                                <i class="fa-solid fa-chevron-left text-sm"></i>
                            </button>
                            <button onclick="nextSlide()" class="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center transition-all z-20 shadow-lg" aria-label="Next Slide">
                                <i class="fa-solid fa-chevron-right text-sm"></i>
                            </button>

                            <!-- Slider Pagination Dots (5 dots) -->
                            <div class="absolute bottom-3 left-0 right-0 flex items-center justify-center gap-2 z-25">
                                <button onclick="goToSlide(0)" class="slider-dot w-3 h-3 rounded-full bg-white transition-all shadow-md" data-index="0" aria-label="Slide 1"></button>
                                <button onclick="goToSlide(1)" class="slider-dot w-3 h-3 rounded-full bg-white/50 hover:bg-white transition-all shadow-md" data-index="1" aria-label="Slide 2"></button>
                                <button onclick="goToSlide(2)" class="slider-dot w-3 h-3 rounded-full bg-white/50 hover:bg-white transition-all shadow-md" data-index="2" aria-label="Slide 3"></button>
                                <button onclick="goToSlide(3)" class="slider-dot w-3 h-3 rounded-full bg-white/50 hover:bg-white transition-all shadow-md" data-index="3" aria-label="Slide 4"></button>
                                <button onclick="goToSlide(4)" class="slider-dot w-3 h-3 rounded-full bg-white/50 hover:bg-white transition-all shadow-md" data-index="4" aria-label="Slide 5"></button>
                            </div>`;

// Replace in htmlContent
// Let's do a more precise replacement or rewrite index.html cleanly with slider-a through slider-e
console.log('Building update script...');
