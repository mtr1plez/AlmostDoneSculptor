import React, { useState, useEffect, useRef } from 'react';
import { Eye, PlayCircle, PauseCircle, AlertCircle, Maximize2, SkipBack, SkipForward } from 'lucide-react';

export default function VideoPreview({ projectName, projectStatus, progress }) {
  const [showPlayer, setShowPlayer] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [editPlan, setEditPlan] = useState(null);
  const [currentFrame, setCurrentFrame] = useState(null);
  const intervalRef = useRef(null);
  const audioRef = useRef(null);
  
  const isReady = projectStatus?.has_edit_plan;

  // Load edit plan
  useEffect(() => {
    if (isReady && !editPlan) {
      loadEditPlan();
    }
  }, [isReady]);

  const loadEditPlan = async () => {
    try {
      const response = await fetch(`http://127.0.0.1:5000/projects/${projectName}/edit-plan`);
      const data = await response.json();
      if (data.success) {
        setEditPlan(data.plan);
      }
    } catch (err) {
      console.error('Failed to load edit plan:', err);
    }
  };

  // Update current frame based on time
  useEffect(() => {
    if (editPlan && editPlan.length > 0) {
      const currentClip = editPlan.find(clip => 
        currentTime >= clip.start && currentTime < clip.end
      );
      
      if (currentClip) {
        setCurrentFrame(currentClip);
      }
    }
  }, [currentTime, editPlan]);

  // Playback logic
  useEffect(() => {
    if (isPlaying && editPlan) {
      const totalDuration = editPlan[editPlan.length - 1]?.end || 0;
      
      intervalRef.current = setInterval(() => {
        setCurrentTime(prev => {
          const next = prev + 0.1;
          if (next >= totalDuration) {
            setIsPlaying(false);
            return 0;
          }
          return next;
        });
      }, 100);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isPlaying, editPlan]);

  const togglePlay = () => {
    if (!isPlaying) {
      // Start playing
      audioRef.current?.play();
      setIsPlaying(true);
    } else {
      // Pause
      audioRef.current?.pause();
      setIsPlaying(false);
    }
  };

  // Sync audio with current time
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.currentTime = currentTime;
    }
  }, [currentTime]);

  const skipForward = () => {
    setCurrentTime(prev => Math.min(prev + 5, editPlan?.[editPlan.length - 1]?.end || 0));
  };

  const skipBackward = () => {
    setCurrentTime(prev => Math.max(prev - 5, 0));
  };

  const handleSeek = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percentage = x / rect.width;
    const totalDuration = editPlan?.[editPlan.length - 1]?.end || 0;
    setCurrentTime(percentage * totalDuration);
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const totalDuration = editPlan?.[editPlan.length - 1]?.end || 0;
  const progressPercent = totalDuration > 0 ? (currentTime / totalDuration) * 100 : 0;

  return (
    <div className="bg-gray-800 p-6 rounded-lg sticky top-6">
      {/* Hidden audio player */}
      <audio 
        ref={audioRef}
        src={`http://127.0.0.1:5000/projects/${projectName}/voice.mp3`}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
      />
      
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">Preview</h3>
        {isReady && (
          <button 
            onClick={() => setShowPlayer(!showPlayer)}
            className="text-sm text-blue-400 hover:text-blue-300 transition flex items-center gap-1"
          >
            <Maximize2 className="w-4 h-4" />
            {showPlayer ? 'Hide' : 'Show'} Player
          </button>
        )}
      </div>

      {/* Video Player Area */}
      <div className="aspect-video bg-gray-900 rounded-lg mb-4 flex items-center justify-center relative overflow-hidden">
        {!isReady ? (
          <div className="text-center p-8">
            <Eye className="w-16 h-16 text-gray-700 mx-auto mb-4" />
            <p className="text-gray-500 text-sm">
              Preview will appear here after processing
            </p>
          </div>
        ) : showPlayer && currentFrame ? (
          <div className="relative w-full h-full bg-black">
            {/* Frame Display */}
            <img 
              src={`http://127.0.0.1:5000/frames/${currentFrame.scene_id}`}
              alt={`Scene ${currentFrame.scene_id}`}
              className="w-full h-full object-contain"
              onError={(e) => {
                console.error(`Failed to load frame ${currentFrame.scene_id}`);
                e.target.style.display = 'none';
                e.target.nextSibling.style.display = 'flex';
              }}
            />
            
            {/* Fallback when image fails */}
            <div 
              style={{ display: 'none' }}
              className="absolute inset-0 flex items-center justify-center bg-gray-800"
            >
              <div className="text-center">
                <div className="text-6xl mb-4">🎬</div>
                <p className="text-gray-400">Scene {currentFrame.scene_id}</p>
              </div>
            </div>
            
            {/* Subtitle Overlay */}
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black via-black/80 to-transparent p-6">
              <p className="text-white text-center drop-shadow-lg">
                {currentFrame.phrase}
              </p>
            </div>

            {/* Controls Overlay */}
            <div className="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 transition bg-black bg-opacity-30">
              <button 
                onClick={togglePlay}
                className="p-4 bg-blue-600 hover:bg-blue-700 rounded-full transition"
              >
                {isPlaying ? (
                  <PauseCircle className="w-12 h-12 text-white" />
                ) : (
                  <PlayCircle className="w-12 h-12 text-white" />
                )}
              </button>
            </div>
          </div>
        ) : showPlayer ? (
          <div className="text-center">
            <PlayCircle 
              onClick={togglePlay}
              className="w-20 h-20 text-blue-500 mx-auto mb-4 cursor-pointer hover:text-blue-400 transition" 
            />
            <p className="text-gray-400 text-sm">
              Click to play preview
            </p>
          </div>
        ) : (
          <div className="text-center">
            <PlayCircle 
              onClick={() => setShowPlayer(true)}
              className="w-20 h-20 text-blue-500 mx-auto mb-4 cursor-pointer hover:text-blue-400 transition" 
            />
            <p className="text-gray-400 text-sm">
              Click to open player
            </p>
          </div>
        )}

        {/* Progress Overlay */}
        {!isReady && progress > 0 && (
          <div className="absolute inset-0 bg-gradient-to-t from-gray-900 via-transparent to-transparent flex items-end justify-center p-6">
            <div className="w-full">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-400">Processing</span>
                <span className="text-sm font-semibold text-white">{progress}%</span>
              </div>
              <div className="w-full h-2 bg-gray-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-500 transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Player Controls */}
      {showPlayer && isReady && (
        <div className="space-y-3">
          {/* Timeline */}
          <div 
            className="h-2 bg-gray-700 rounded-full cursor-pointer group"
            onClick={handleSeek}
          >
            <div 
              className="h-full bg-blue-500 rounded-full transition group-hover:bg-blue-400"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {/* Time Display */}
          <div className="flex items-center justify-between text-sm text-gray-400">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(totalDuration)}</span>
          </div>

          {/* Control Buttons */}
          <div className="flex items-center justify-center gap-4">
            <button
              onClick={skipBackward}
              className="p-2 hover:bg-gray-700 rounded transition"
            >
              <SkipBack className="w-5 h-5" />
            </button>
            
            <button
              onClick={togglePlay}
              className="p-3 bg-blue-600 hover:bg-blue-700 rounded-full transition"
            >
              {isPlaying ? (
                <PauseCircle className="w-6 h-6" />
              ) : (
                <PlayCircle className="w-6 h-6" />
              )}
            </button>

            <button
              onClick={skipForward}
              className="p-2 hover:bg-gray-700 rounded transition"
            >
              <SkipForward className="w-5 h-5" />
            </button>
          </div>

          {/* Current Clip Info */}
          {currentFrame && (
            <div className="text-xs text-gray-500 text-center">
              Scene {currentFrame.scene_id} • {editPlan?.findIndex(c => c === currentFrame) + 1} of {editPlan?.length}
            </div>
          )}
        </div>
      )}

      {/* Project Info */}
      <div className="space-y-3 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-gray-400">Project:</span>
          <span className="text-white font-medium">{projectName}</span>
        </div>
        
        <div className="flex items-center justify-between">
          <span className="text-gray-400">Status:</span>
          <span className={`font-medium ${isReady ? 'text-green-400' : 'text-yellow-400'}`}>
            {isReady ? 'Ready to Export' : 'Processing...'}
          </span>
        </div>

        {projectStatus && (
          <>
            <div className="pt-3 border-t border-gray-700">
              <div className="text-xs text-gray-500 uppercase tracking-wider mb-2">
                Pipeline Status
              </div>
              <div className="space-y-2">
                <StatusItem
                  label="Transcript"
                  completed={projectStatus.has_transcript}
                />
                <StatusItem
                  label="Video Indexed"
                  completed={projectStatus.has_frames && projectStatus.has_embeddings}
                />
                <StatusItem
                  label="Scenes Analyzed"
                  completed={projectStatus.has_characters}
                />
                <StatusItem
                  label="Edit Plan"
                  completed={projectStatus.has_edit_plan}
                />
              </div>
            </div>
          </>
        )}

        {/* Warning if files missing */}
        {projectStatus && (!projectStatus.has_video || !projectStatus.has_audio) && (
          <div className="flex items-start gap-2 p-3 bg-yellow-900 bg-opacity-20 border border-yellow-800 rounded-lg">
            <AlertCircle className="w-4 h-4 text-yellow-500 flex-shrink-0 mt-0.5" />
            <div className="text-xs text-yellow-300">
              {!projectStatus.has_video && <div>Missing: movie.mp4</div>}
              {!projectStatus.has_audio && <div>Missing: voice.mp3</div>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function StatusItem({ label, completed }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-gray-400 text-xs">{label}</span>
      <div className="flex items-center gap-2">
        <div className={`w-2 h-2 rounded-full ${completed ? 'bg-green-500' : 'bg-gray-600'}`} />
        <span className={`text-xs ${completed ? 'text-green-400' : 'text-gray-500'}`}>
          {completed ? 'Done' : 'Pending'}
        </span>
      </div>
    </div>
  );
}