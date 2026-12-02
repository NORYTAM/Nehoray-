import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import EngagementCelebration from "../../components/EngagementCelebration";
import { DesktopSidebar } from "../../components/home/DesktopSidebar";
import { HomeHeader } from "../../components/home/HomeHeader";
import ProfileCard from "../../components/home/ProfileCard";
import SponsoredAdsCarousel from "../../components/home/SponsoredAdsCarousel";
import NotificationPanel from "../../components/NotificationPanel";
import { useEngagementCelebrations } from "../../hooks/useEngagementCelebrations";
import { useHomeProfiles } from "../../hooks/useHomeProfiles";
import { useProfileGridLayout } from "../../hooks/useProfileGridLayout";
import { useResponsiveLayout } from "../../hooks/useResponsiveLayout";
import { useUnreadNotificationsCount } from "../../hooks/useUnreadNotificationsCount";
import { useWebTabVisible } from "../../hooks/useWebTabVisible";
import { supabase } from "../../lib/supabase";
import { Profile } from "../../types/homeTypes";

/** Web desktop home photos are 40% shorter than the default 3:4 web card. */
const DESKTOP_PHOTO_ASPECT_RATIO = (3 / 4) / 0.6;

export default function HomeScreen() {
  const isTabVisible = useWebTabVisible();
  const { cardWidthPercent, columns } = useProfileGridLayout();
  const { isDesktop, isWeb } = useResponsiveLayout();
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  useEffect(() => {
    const loadCurrentUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        setCurrentUserId(user.id);
      }
    };
    loadCurrentUser();
  }, []);

  const { showCelebration, celebrationData, closeCelebration } =
    useEngagementCelebrations(currentUserId);

  const { unreadCount: unreadNotifCount } = useUnreadNotificationsCount();
  const [notificationPanelVisible, setNotificationPanelVisible] =
    useState(false);
  const listRef = useRef<ScrollViewInstance>(null);

  // Profile data and filters
  const {
    currentUserProfile,
    filteredProfiles,
    visibleProfiles,
    hasMore,
    loadMore,
    loading,
    loadFailed,
    refreshing,
    searchQuery,
    filterState,
    setSearchQuery,
    setFilterState,
    onRefresh,
  } = useHomeProfiles();

  const profileRows = useMemo(() => {
    const rows: Profile[][] = [];
    for (let index = 0; index < visibleProfiles.length; index += columns) {
      rows.push(visibleProfiles.slice(index, index + columns));
    }
    return rows;
  }, [visibleProfiles, columns]);

  useEffect(() => {
    listRef.current?.scrollTo({ y: 0, animated: false });
  }, [filterState.sortBy]);

  // Pick up pending filters when returning from the filters screen
  useFocusEffect(
    useCallback(() => {
      const checkPendingFilters = async () => {
        try {
          const pendingFilters = await AsyncStorage.getItem("pendingFilters");
          if (pendingFilters) {
            const newFilters = JSON.parse(pendingFilters);
            setFilterState(newFilters);
            await AsyncStorage.removeItem("pendingFilters");
          }
        } catch (error) {
          console.error("Error loading pending filters:", error);
        }
      };

      checkPendingFilters();
    }, [setFilterState]),
  );

  // Handlers
  const handleProfilePress = (profile: Profile) => {
    router.push(`/profile-details?id=${profile.id}`);
  };

  const handleScroll = (event: any) => {
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    const isNearBottom =
      layoutMeasurement.height + contentOffset.y >= contentSize.height - 300;
    if (isNearBottom && hasMore) {
      loadMore();
    }
  };

  // Get active filters for display
  const getActiveFilters = () => {
    const activeFilters: { label: string; removeKey: string }[] = [];

    if (filterState.genderFilter !== "all") {
      const label =
        filterState.genderFilter === "male"
          ? "See first: Boys"
          : "See first: Girls";
      activeFilters.push({ label, removeKey: "genderFilter" });
    }

    // Age filters
    if (filterState.selectedAgeOption) {
      activeFilters.push({
        label: `Age: ${filterState.selectedAgeOption}`,
        removeKey: "selectedAgeOption",
      });
    } else if (filterState.exactAge !== null) {
      activeFilters.push({
        label: `Age: ${filterState.exactAge}`,
        removeKey: "exactAge",
      });
    } else if (filterState.minAge !== null || filterState.maxAge !== null) {
      const min = filterState.minAge ?? "";
      const max = filterState.maxAge ?? "";
      activeFilters.push({
        label: `Age: ${min}-${max}`,
        removeKey: "customAge",
      });
    }

    // Location filters
    if (filterState.selectedCountries.length > 0) {
      activeFilters.push({
        label: `Country: ${filterState.selectedCountries[0]}`,
        removeKey: "selectedCountries",
      });
    }
    if (filterState.selectedStates.length > 0) {
      filterState.selectedStates.forEach((state) => {
        activeFilters.push({
          label: `State: ${state}`,
          removeKey: `state_${state}`,
        });
      });
    }
    if (filterState.selectedCities.length > 0) {
      filterState.selectedCities.forEach((city) => {
        activeFilters.push({
          label: `City: ${city}`,
          removeKey: `city_${city}`,
        });
      });
    }

    // Hashkafa
    filterState.selectedHashkafa.forEach((hashkafa) => {
      activeFilters.push({
        label: hashkafa,
        removeKey: `hashkafa_${hashkafa}`,
      });
    });

    // Nationality
    filterState.selectedNationality.forEach((nationality) => {
      activeFilters.push({
        label: nationality,
        removeKey: `nationality_${nationality}`,
      });
    });

    // Marital Status
    filterState.selectedMaritalStatus.forEach((status) => {
      activeFilters.push({
        label: status,
        removeKey: `maritalStatus_${status}`,
      });
    });

    // Has Children
    if (filterState.hasChildren !== null) {
      activeFilters.push({
        label: filterState.hasChildren ? "Has Children" : "No Children",
        removeKey: "hasChildren",
      });
    }

    // Education
    filterState.selectedEducation.forEach((education) => {
      activeFilters.push({
        label: education,
        removeKey: `education_${education}`,
      });
    });

    // Occupation
    filterState.selectedOccupation.forEach((occupation) => {
      activeFilters.push({
        label: occupation,
        removeKey: `occupation_${occupation}`,
      });
    });

    // Height
    if (
      filterState.minHeightFeet !== null ||
      filterState.minHeightInches !== null ||
      filterState.maxHeightFeet !== null ||
      filterState.maxHeightInches !== null
    ) {
      const minHeight =
        filterState.minHeightFeet !== null &&
        filterState.minHeightInches !== null
          ? `${filterState.minHeightFeet}'${filterState.minHeightInches}"`
          : filterState.minHeightFeet !== null
            ? `${filterState.minHeightFeet}'`
            : "";
      const maxHeight =
        filterState.maxHeightFeet !== null &&
        filterState.maxHeightInches !== null
          ? `${filterState.maxHeightFeet}'${filterState.maxHeightInches}"`
          : filterState.maxHeightFeet !== null
            ? `${filterState.maxHeightFeet}'`
            : "";
      const heightLabel =
        minHeight && maxHeight
          ? `Height: ${minHeight}-${maxHeight}`
          : minHeight
            ? `Height: ${minHeight}+`
            : maxHeight
              ? `Height: up to ${maxHeight}`
              : "Height";
      activeFilters.push({ label: heightLabel, removeKey: "height" });
    }

    // Sorting
    if (filterState.sortBy) {
      const sortLabel =
        filterState.sortBy === "newest"
          ? "Newest First"
          : filterState.sortBy === "oldest"
            ? "Oldest First"
            : filterState.sortBy === "youngest"
              ? "Youngest First"
              : filterState.sortBy === "pictures_to_none"
                ? "Pictures to No Pictures"
                : filterState.sortBy === "none_to_pictures"
                  ? "No Pictures to Pictures"
                  : "";
      activeFilters.push({ label: `Sort: ${sortLabel}`, removeKey: "sortBy" });
    }

    // Ask Me Fields
    if (filterState.hasAskMeFields) {
      activeFilters.push({
        label: 'Has "Ask Me"',
        removeKey: "hasAskMeFields",
      });
    }

    // Photo filter
    if (filterState.hasPhoto !== null) {
      const photoLabel = filterState.hasPhoto ? "Has Photo" : "No Photo";
      activeFilters.push({ label: photoLabel, removeKey: "hasPhoto" });
    }

    // One-time photo filter
    if (filterState.hasOneTimePhoto) {
      activeFilters.push({
        label: "One Time Photo",
        removeKey: "hasOneTimePhoto",
      });
    }

    if (filterState.hasPrivatePhoto) {
      activeFilters.push({
        label: "Private Photo",
        removeKey: "hasPrivatePhoto",
      });
    }

    // Gender-specific filters
    if (filterState.selectedTorahLearning) {
      filterState.selectedTorahLearning.forEach((learning) => {
        activeFilters.push({
          label: `Torah: ${learning}`,
          removeKey: `torahLearning_${learning}`,
        });
      });
    }

    if (filterState.selectedPraying) {
      filterState.selectedPraying.forEach((praying) => {
        activeFilters.push({
          label: `Praying: ${praying}`,
          removeKey: `praying_${praying}`,
        });
      });
    }

    if (filterState.selectedHeadCovering) {
      filterState.selectedHeadCovering.forEach((covering) => {
        activeFilters.push({
          label: `Head Covering: ${covering}`,
          removeKey: `headCovering_${covering}`,
        });
      });
    }

    if (filterState.selectedPostHighSchool) {
      filterState.selectedPostHighSchool.forEach((path) => {
        activeFilters.push({
          label: `Post-HS: ${path}`,
          removeKey: `postHighSchool_${path}`,
        });
      });
    }

    if (filterState.wearsBlackHat !== null) {
      activeFilters.push({
        label: filterState.wearsBlackHat ? "Wears Black Hat" : "No Black Hat",
        removeKey: "wearsBlackHat",
      });
    }

    return activeFilters;
  };

  // Remove a specific filter
  const removeFilter = (removeKey: string) => {
    const newFilterState = { ...filterState };

    if (removeKey === "genderFilter") {
      newFilterState.genderFilter = "all";
    } else if (removeKey === "selectedAgeOption") {
      newFilterState.selectedAgeOption = null;
    } else if (removeKey === "exactAge") {
      newFilterState.exactAge = null;
    } else if (removeKey === "customAge") {
      newFilterState.minAge = null;
      newFilterState.maxAge = null;
    } else if (removeKey === "selectedCountries") {
      newFilterState.selectedCountries = [];
    } else if (removeKey.startsWith("state_")) {
      const state = removeKey.replace("state_", "");
      newFilterState.selectedStates = newFilterState.selectedStates.filter(
        (s) => s !== state,
      );
    } else if (removeKey.startsWith("city_")) {
      const city = removeKey.replace("city_", "");
      newFilterState.selectedCities = newFilterState.selectedCities.filter(
        (c) => c !== city,
      );
    } else if (removeKey.startsWith("hashkafa_")) {
      const hashkafa = removeKey.replace("hashkafa_", "");
      newFilterState.selectedHashkafa = newFilterState.selectedHashkafa.filter(
        (h) => h !== hashkafa,
      );
    } else if (removeKey.startsWith("nationality_")) {
      const nationality = removeKey.replace("nationality_", "");
      newFilterState.selectedNationality =
        newFilterState.selectedNationality.filter((n) => n !== nationality);
    } else if (removeKey.startsWith("maritalStatus_")) {
      const status = removeKey.replace("maritalStatus_", "");
      newFilterState.selectedMaritalStatus =
        newFilterState.selectedMaritalStatus.filter((s) => s !== status);
    } else if (removeKey === "hasChildren") {
      newFilterState.hasChildren = null;
    } else if (removeKey.startsWith("education_")) {
      const education = removeKey.replace("education_", "");
      newFilterState.selectedEducation =
        newFilterState.selectedEducation.filter((e) => e !== education);
    } else if (removeKey.startsWith("occupation_")) {
      const occupation = removeKey.replace("occupation_", "");
      newFilterState.selectedOccupation =
        newFilterState.selectedOccupation.filter((o) => o !== occupation);
    } else if (removeKey === "height") {
      newFilterState.minHeightFeet = null;
      newFilterState.minHeightInches = null;
      newFilterState.maxHeightFeet = null;
      newFilterState.maxHeightInches = null;
    } else if (removeKey === "sortBy") {
      newFilterState.sortBy = null;
    } else if (removeKey === "hasAskMeFields") {
      newFilterState.hasAskMeFields = false;
    } else if (removeKey === "hasPhoto") {
      newFilterState.hasPhoto = null;
    } else if (removeKey === "hasOneTimePhoto") {
      newFilterState.hasOneTimePhoto = false;
    } else if (removeKey === "hasPrivatePhoto") {
      newFilterState.hasPrivatePhoto = false;
    } else if (removeKey.startsWith("torahLearning_")) {
      const learning = removeKey.replace("torahLearning_", "");
      newFilterState.selectedTorahLearning =
        newFilterState.selectedTorahLearning.filter((l) => l !== learning);
    } else if (removeKey.startsWith("praying_")) {
      const praying = removeKey.replace("praying_", "");
      newFilterState.selectedPraying = newFilterState.selectedPraying.filter(
        (p) => p !== praying,
      );
    } else if (removeKey.startsWith("headCovering_")) {
      const covering = removeKey.replace("headCovering_", "");
      newFilterState.selectedHeadCovering =
        newFilterState.selectedHeadCovering.filter((h) => h !== covering);
    } else if (removeKey.startsWith("postHighSchool_")) {
      const path = removeKey.replace("postHighSchool_", "");
      newFilterState.selectedPostHighSchool =
        newFilterState.selectedPostHighSchool.filter((p) => p !== path);
    } else if (removeKey === "wearsBlackHat") {
      newFilterState.wearsBlackHat = null;
    }

    setFilterState(newFilterState);
  };

  const activeFilters = getActiveFilters();

  const handleOpenFilters = () => {
    router.push({
      pathname: "/filters",
      params: {
        filterState: JSON.stringify(filterState),
        userRole: currentUserProfile?.role ?? "",
        userGender: currentUserProfile?.gender ?? "",
      },
    });
  };

  if (!isTabVisible) {
    return null;
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Engagement Celebration */}
      {showCelebration && celebrationData && (
        <EngagementCelebration
          visible={showCelebration}
          coupleName1={celebrationData.coupleName1}
          coupleName2={celebrationData.coupleName2}
          onClose={closeCelebration}
        />
      )}

      {/* Header */}
      <HomeHeader
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        unreadCount={unreadNotifCount}
        onNotificationPress={() => setNotificationPanelVisible(true)}
        onFilterPress={handleOpenFilters}
        isDesktop={isDesktop}
      />

      {/* Main Content Area - Desktop: Sidebar + Grid, Mobile: Grid only */}
      <View style={isDesktop ? styles.desktopLayout : styles.mobileLayout}>
        {/* Desktop Sidebar */}
        {isDesktop && (
          <DesktopSidebar
            profileCount={filteredProfiles.length}
            visibleCount={visibleProfiles.length}
            activeFiltersCount={activeFilters.length}
            onOpenFilters={handleOpenFilters}
            currentUserProfile={currentUserProfile}
          />
        )}

        {/* Main Content */}
        <View style={styles.mainContent}>
          {/* Active Filters Summary */}
          {activeFilters.length > 0 && (
            <View style={styles.filtersSummary}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filtersScrollContent}
              >
                {activeFilters.map((filter, index) => (
                  <View key={index} style={styles.filterBadge}>
                    <Text style={styles.filterBadgeText}>{filter.label}</Text>
                    <TouchableOpacity
                      onPress={() => removeFilter(filter.removeKey)}
                      style={styles.filterBadgeRemove}
                    >
                      <Ionicons name="close-circle" size={16} color="#666" />
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Profiles Grid */}
          <ScrollView
            ref={listRef}
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
            scrollEventThrottle={200}
            onScroll={handleScroll}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={["#1293DA"]}
                tintColor="#1293DA"
              />
            }
          >
            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#1293DA" />
                <Text style={styles.loadingText}>Loading profiles...</Text>
              </View>
            ) : loadFailed ? (
              <View style={styles.emptyContainer}>
                <Ionicons name="alert-circle-outline" size={80} color="#ccc" />
                <Text style={styles.emptyText}>Unable to load profiles</Text>
                <Text style={styles.emptySubtext}>Please try refreshing. Your existing profile and matches are not changed by this error.</Text>
                <TouchableOpacity onPress={() => { void onRefresh(); }}>
                  <Text style={styles.emptyText}>Try again</Text>
                </TouchableOpacity>
              </View>
            ) : filteredProfiles.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Ionicons name="people-outline" size={80} color="#ccc" />
                <Text style={styles.emptyText}>No profiles found</Text>
                <Text style={styles.emptySubtext}>
                  {searchQuery
                    ? "Try adjusting your search 🔍"
                    : "Check back later for new profiles ✨"}
                </Text>
              </View>
            ) : (
              <>
                <View style={styles.profilesGrid}>
                  {profileRows.map((row, rowIndex) => (
                    <View key={row[0]?.id ?? `row-${rowIndex}`} style={styles.profileRow}>
                      {row.map((profile) => (
                        <ProfileCard
                          key={profile.id}
                          profile={profile}
                          onPress={handleProfilePress}
                          cardWidthPercent={cardWidthPercent}
                          photoAspectRatio={
                            isWeb && isDesktop ? DESKTOP_PHOTO_ASPECT_RATIO : undefined
                          }
                        />
                      ))}
                      {row.length < columns &&
                        Array.from({ length: columns - row.length }).map((_, padIndex) => (
                          <View
                            key={`pad-${rowIndex}-${padIndex}`}
                            style={{ width: `${cardWidthPercent}%` }}
                          />
                        ))}
                    </View>
                  ))}
                </View>
                {!hasMore && filteredProfiles.length > 0 && (
                  <Text style={styles.endOfListText}>
                    Showing all {filteredProfiles.length} profiles
                  </Text>
                )}
              </>
            )}
          </ScrollView>
          {hasMore && !loading && filteredProfiles.length > 0 && (
            <TouchableOpacity
              style={styles.loadMoreButton}
              onPress={loadMore}
              accessibilityRole="button"
            >
              <Text style={styles.loadMoreButtonText}>Load more profiles</Text>
            </TouchableOpacity>
          )}
          <SponsoredAdsCarousel />
        </View>
      </View>

      <NotificationPanel
        visible={notificationPanelVisible}
        onClose={() => setNotificationPanelVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minHeight: 0,
    backgroundColor: "#f9f9f9",
  },
  desktopLayout: {
    flex: 1,
    minHeight: 0,
    flexDirection: "row",
    gap: 24,
    paddingHorizontal: 32,
    paddingTop: 24,
  },
  mobileLayout: {
    flex: 1,
    minHeight: 0,
  },
  mainContent: {
    flex: 1,
    minHeight: 0,
  },
  scrollView: {
    flex: 1,
    minHeight: 0,
  },
  scrollContent: {
    flexGrow: 1,
  },
  profilesGrid: {
    padding: 16,
  },
  profileRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 100,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: "#666",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 100,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#333",
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: "#666",
    marginTop: 8,
    textAlign: "center",
    paddingHorizontal: 40,
  },
  loadMoreButton: {
    alignSelf: "center",
    marginVertical: 8,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 20,
    backgroundColor: "#1293DA",
  },
  loadMoreButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#fff",
  },
  endOfListText: {
    textAlign: "center",
    color: "#aaa",
    fontSize: 13,
    paddingVertical: 20,
  },
  filtersSummary: {
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
    paddingVertical: 12,
  },
  filtersScrollContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f0f0f0",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
    gap: 6,
  },
  filterBadgeText: {
    fontSize: 13,
    color: "#333",
    fontWeight: "500",
  },
  filterBadgeRemove: {
    padding: 2,
  },
});
